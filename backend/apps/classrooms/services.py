import asyncio
import json
import os
import secrets
from livekit import api
from .models import LiveMeeting

def _livekit_credentials():
    values = (os.getenv("LIVEKIT_URL"), os.getenv("LIVEKIT_API_KEY"), os.getenv("LIVEKIT_API_SECRET"))
    if not all(values):
        raise RuntimeError("LiveKit is not configured. Set LIVEKIT_URL, LIVEKIT_API_KEY and LIVEKIT_API_SECRET.")
    return values

async def _ensure_room(room_name):
    websocket_url, key, secret = _livekit_credentials()
    # LiveKit's browser connection URL is wss://; its server API uses https://.
    server_api_url = websocket_url.replace("wss://", "https://", 1).replace("ws://", "http://", 1)
    client = api.LiveKitAPI(server_api_url, key, secret)
    try:
        await client.room.create_room(api.CreateRoomRequest(name=room_name, empty_timeout=600, max_participants=100))
    except Exception as exc:
        # A concurrent request may have created this room first.
        rooms = await client.room.list_rooms(api.proto_room.ListRoomsRequest(names=[room_name]))
        if not rooms.rooms:
            raise exc
    finally:
        await client.aclose()

def create_or_get_meeting(lesson):
    meeting, created = LiveMeeting.objects.get_or_create(
        lesson=lesson,
        defaults={"provider": LiveMeeting.Provider.LIVEKIT, "room_name": f"olm-{lesson.id.hex}-{secrets.token_urlsafe(8)}"},
    )
    if meeting.provider != LiveMeeting.Provider.LIVEKIT:
        raise RuntimeError("This lesson is assigned to a different video provider.")
    if created:
        try:
            asyncio.run(_ensure_room(meeting.room_name))
        except Exception:
            meeting.delete()
            raise
    return meeting

def issue_livekit_token(user, meeting, is_teacher=False):
    websocket_url, key, secret = _livekit_credentials()
    grants = api.VideoGrants(
        room_join=True,
        room=meeting.room_name,
        can_publish=True,
        can_subscribe=True,
        can_publish_data=True,
        room_admin=is_teacher,
    )
    token = api.AccessToken(key, secret).with_identity(str(user.pk)).with_name(user.get_full_name() or user.email).with_grants(grants).to_jwt()
    return {"provider": "livekit", "server_url": websocket_url, "room_name": meeting.room_name, "token": token}


def issue_livekit_guest_token(identity, name, meeting):
    websocket_url, key, secret = _livekit_credentials()
    grants = api.VideoGrants(
        room_join=True,
        room=meeting.room_name,
        can_publish=False,
        can_subscribe=True,
        can_publish_data=True,
    )
    token = api.AccessToken(key, secret).with_identity(identity).with_name(name).with_grants(grants).to_jwt()
    return {"provider": "livekit", "server_url": websocket_url, "room_name": meeting.room_name, "token": token}


def remove_livekit_participant(meeting, identity):
    async def _remove():
        websocket_url, key, secret = _livekit_credentials()
        server_api_url = websocket_url.replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, key, secret)
        try:
            await client.room.remove_participant(
                api.RoomParticipantIdentity(room=meeting.room_name, identity=identity)
            )
        finally:
            await client.aclose()
    asyncio.run(_remove())


def remove_livekit_participant_if_present(meeting, identity):
    """Remove an identity from a room without failing when it already left."""
    async def _remove_if_present():
        websocket_url, key, secret = _livekit_credentials()
        server_api_url = websocket_url.rstrip("/").replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, key, secret)
        try:
            response = await client.room.list_participants(
                api.ListParticipantsRequest(room=meeting.room_name)
            )
            if not any(participant.identity == identity for participant in response.participants):
                return False
            await client.room.remove_participant(
                api.RoomParticipantIdentity(room=meeting.room_name, identity=identity)
            )
            return True
        finally:
            await client.aclose()
    return asyncio.run(_remove_if_present())


def set_livekit_participant_publish_permission(meeting, identity, can_publish):
    """
    Grant or revoke a connected learner's ability to publish media.

    Do not populate can_publish_sources with string names here: that field is
    a protobuf enum list and string values are not portable across livekit-api
    SDK versions. Leaving it unset lets LiveKit apply the can_publish flag to
    the participant's available media sources.
    """
    async def _update():
        websocket_url, key, secret = _livekit_credentials()
        server_api_url = websocket_url.rstrip("/").replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, key, secret)
        try:
            # update_participant itself signs a room_admin token for this room.
            await client.room.update_participant(
                api.UpdateParticipantRequest(
                    room=meeting.room_name,
                    identity=identity,
                    permission=api.ParticipantPermission(
                        can_subscribe=True,
                        can_publish=bool(can_publish),
                        can_publish_data=True,
                    ),
                )
            )
        finally:
            await client.aclose()
    asyncio.run(_update())


def end_livekit_room(room_name):
    """Delete a LiveKit room, falling back to removing each participant."""
    async def _end():
        websocket_url, key, secret = _livekit_credentials()
        server_api_url = websocket_url.rstrip("/").replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, key, secret)
        try:
            try:
                await client.room.delete_room(api.DeleteRoomRequest(room=room_name))
                return
            except Exception as delete_error:
                # Some provider states reject delete_room even though participant
                # removal remains available (for example, an already-closing room).
                try:
                    response = await client.room.list_participants(
                        api.ListParticipantsRequest(room=room_name)
                    )
                except Exception:
                    raise delete_error
                remaining = list(getattr(response, "participants", []) or [])
                if not remaining:
                    return
                failures = []
                for participant in remaining:
                    try:
                        await client.room.remove_participant(
                            api.RoomParticipantIdentity(
                                room=room_name,
                                identity=participant.identity,
                            )
                        )
                    except Exception as exc:
                        failures.append(exc)
                if failures:
                    raise RuntimeError(
                        f"Could not disconnect {len(failures)} participant(s) from the live room."
                    ) from failures[0]
        finally:
            await client.aclose()
    asyncio.run(_end())


def mute_livekit_participant_tracks(meeting, identity, scope="all"):
    """Mute a connected participant's published tracks.

    ``scope`` is one of ``audio``, ``video``, ``screen`` or ``all``. LiveKit
    represents a screen share as a video track whose source is screen_share,
    so the two video scopes are distinguished by the published track source.
    """
    async def _mute():
        websocket_url, key, secret = _livekit_credentials()
        server_api_url = websocket_url.rstrip("/").replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, key, secret)
        try:
            response = await client.room.list_participants(
                api.ListParticipantsRequest(room=meeting.room_name)
            )
            target = next(
                (p for p in response.participants if p.identity == identity), None
            )
            if target is None:
                raise LookupError("That participant is not connected to the classroom.")
            muted = 0
            for track in target.tracks:
                track_type = int(getattr(track, "type", -1))
                source = int(getattr(track, "source", -1))
                is_audio = track_type == 0 or source in (2, 4)
                is_screen = source == 3 or source == 4
                is_video = track_type == 1 and not is_screen
                should_mute = (
                    scope == "all"
                    or (scope == "audio" and is_audio and not is_screen)
                    or (scope == "video" and is_video)
                    or (scope == "screen" and is_screen)
                )
                if not should_mute:
                    continue
                await client.room.mute_published_track(
                    api.MuteRoomTrackRequest(
                        room=meeting.room_name,
                        identity=identity,
                        track_sid=track.sid,
                        muted=True,
                    )
                )
                muted += 1
            return muted
        finally:
            await client.aclose()
    return asyncio.run(_mute())


def send_livekit_data(meeting, payload, destination_identities=None):
    """Best-effort real-time classroom signal.

    Chat, hand raises and permissions are persisted in the backend; this packet
    only nudges connected clients to refresh immediately. Failure is harmless
    because clients also poll the authoritative endpoints.
    """
    async def _send():
        websocket_url, key, secret = _livekit_credentials()
        server_api_url = websocket_url.rstrip("/").replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, key, secret)
        try:
            kwargs = {
                "room": meeting.room_name,
                "data": json.dumps(payload).encode("utf-8"),
            }
            if destination_identities:
                kwargs["destination_identities"] = list(destination_identities)
            data_packet = getattr(api, "DataPacket", None)
            reliable = getattr(getattr(data_packet, "Kind", None), "RELIABLE", None)
            if reliable is not None:
                kwargs["kind"] = reliable
            await client.room.send_data(api.SendDataRequest(**kwargs))
        finally:
            await client.aclose()
    return asyncio.run(_send())


def _r2_client():
    import boto3
    account = os.getenv("CLOUDFLARE_R2_ACCOUNT_ID", "")
    access_key = os.getenv("CLOUDFLARE_R2_ACCESS_KEY_ID", "")
    secret_key = os.getenv("CLOUDFLARE_R2_SECRET_ACCESS_KEY", "")
    bucket = os.getenv("CLOUDFLARE_R2_BUCKET", "livelearn")
    endpoint = os.getenv("CLOUDFLARE_R2_ENDPOINT") or (f"https://{account}.r2.cloudflarestorage.com" if account else "")
    if not all((account, access_key, secret_key, bucket, endpoint)):
        raise RuntimeError("Cloudflare R2 is not configured.")
    client = boto3.client("s3", endpoint_url=endpoint, region_name="auto",
        aws_access_key_id=access_key, aws_secret_access_key=secret_key)
    return client, bucket


def start_livekit_recording(lesson, meeting):
    from django.utils import timezone
    from .models import LessonRecording
    existing = LessonRecording.objects.filter(lesson=lesson, status__in=(
        LessonRecording.Status.STARTING, LessonRecording.Status.RECORDING,
        LessonRecording.Status.PROCESSING)).first()
    if existing:
        return existing
    _, bucket = _r2_client()
    object_key = f"recordings/{lesson.id}/{secrets.token_hex(10)}.mp4"
    recording = LessonRecording.objects.create(lesson=lesson, object_key=object_key)
    endpoint = os.getenv("CLOUDFLARE_R2_ENDPOINT") or f"https://{os.getenv('CLOUDFLARE_R2_ACCOUNT_ID')}.r2.cloudflarestorage.com"

    async def _start():
        server_url, api_key, api_secret = _livekit_credentials()
        server_api_url = server_url.rstrip("/").replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, api_key, api_secret)
        try:
            output = api.EncodedFileOutput(
                file_type=api.EncodedFileType.MP4,
                filepath=object_key,
                s3=api.S3Upload(
                    access_key=os.getenv("CLOUDFLARE_R2_ACCESS_KEY_ID"),
                    secret=os.getenv("CLOUDFLARE_R2_SECRET_ACCESS_KEY"),
                    bucket=bucket, region="auto", endpoint=endpoint, force_path_style=True))
            # Keep the full 720p classroom frame while reducing the default
            # 3 Mbps video stream to 1.8 Mbps. Speech remains at 128 kbps.
            # Encoding happens inside LiveKit Egress, avoiding a second lossy
            # transcode and an additional worker after the lesson.
            recording_options = api.EncodingOptions(
                width=1280,
                height=720,
                framerate=30,
                video_bitrate=int(os.getenv("LIVEKIT_RECORDING_VIDEO_BITRATE_KBPS", "1800")),
                audio_bitrate=int(os.getenv("LIVEKIT_RECORDING_AUDIO_BITRATE_KBPS", "128")),
                audio_frequency=48000,
            )
            request = api.RoomCompositeEgressRequest(
                room_name=meeting.room_name,
                layout="speaker",
                file_outputs=[output],
                advanced=recording_options,
            )
            return await client.egress.start_room_composite_egress(request)
        finally:
            await client.aclose()

    try:
        info = asyncio.run(_start())
        recording.egress_id = getattr(info, "egress_id", "") or ""
        recording.status = LessonRecording.Status.RECORDING
        recording.save(update_fields=("egress_id", "status"))
    except Exception as exc:
        recording.status = LessonRecording.Status.FAILED
        recording.error_message = str(exc)[:500]
        recording.completed_at = timezone.now()
        recording.save(update_fields=("status", "error_message", "completed_at"))
        raise
    return recording


def stop_livekit_recording(lesson):
    from django.utils import timezone
    from .models import LessonRecording
    recording = LessonRecording.objects.filter(
        lesson=lesson, status__in=(LessonRecording.Status.STARTING, LessonRecording.Status.RECORDING)
    ).order_by("-created_at").first()
    if not recording or not recording.egress_id:
        return recording

    async def _stop():
        server_url, api_key, api_secret = _livekit_credentials()
        server_api_url = server_url.rstrip("/").replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, api_key, api_secret)
        try:
            return await client.egress.stop_egress(api.StopEgressRequest(egress_id=recording.egress_id))
        finally:
            await client.aclose()

    info = asyncio.run(_stop())
    recording.status = LessonRecording.Status.PROCESSING
    recording.completed_at = timezone.now()
    file_results = list(getattr(info, "file_results", []) or [])
    file_duration_ns = int(getattr(file_results[0], "duration", 0) or 0) if file_results else 0
    started_at = int(getattr(info, "started_at", 0) or 0)
    ended_at = int(getattr(info, "ended_at", 0) or 0)
    duration_ns = file_duration_ns or max(0, ended_at - started_at)
    recording.duration_seconds = int(duration_ns / 1_000_000_000) if duration_ns else max(0, int((timezone.now() - recording.created_at).total_seconds()))
    if file_results:
        recording.file_size_bytes = int(getattr(file_results[0], "size", 0) or 0)
    recording.save(update_fields=("status", "completed_at", "duration_seconds", "file_size_bytes"))
    return recording


def get_recording_download_url(recording, download=False):
    from .models import LessonRecording
    if not recording.object_key or not recording.is_enabled:
        return None
    try:
        client, bucket = _r2_client()
        meta = client.head_object(Bucket=bucket, Key=recording.object_key)
        recording.file_size_bytes = int(meta.get("ContentLength", 0) or 0)
        if recording.status == LessonRecording.Status.PROCESSING:
            recording.status = LessonRecording.Status.READY
        recording.save(update_fields=("file_size_bytes", "status"))
        params = {"Bucket": bucket, "Key": recording.object_key}
        if download:
            safe_name = "".join(ch for ch in (recording.lesson.topic or recording.lesson.title) if ch.isalnum() or ch in " -_").strip() or "LiveLearn-recording"
            params["ResponseContentDisposition"] = f'attachment; filename="{safe_name}.mp4"'
        else:
            params["ResponseContentDisposition"] = "inline"
            params["ResponseContentType"] = "video/mp4"
        ttl = int(os.getenv("R2_PRESIGNED_URL_TTL", "14400"))
        return client.generate_presigned_url("get_object", Params=params, ExpiresIn=max(60, min(ttl, 14400)))
    except Exception:
        return None


def delete_recording_object(object_key):
    if not object_key:
        return
    client, bucket = _r2_client()
    client.delete_object(Bucket=bucket, Key=object_key)
