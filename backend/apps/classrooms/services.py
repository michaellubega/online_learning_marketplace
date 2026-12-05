import asyncio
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
        can_publish=is_teacher,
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
    """Delete a LiveKit room so connected participants are disconnected."""
    async def _end():
        websocket_url, key, secret = _livekit_credentials()
        server_api_url = websocket_url.replace("wss://", "https://", 1).replace("ws://", "http://", 1)
        client = api.LiveKitAPI(server_api_url, key, secret)
        try:
            await client.room.delete_room(api.DeleteRoomRequest(room=room_name))
        finally:
            await client.aclose()
    asyncio.run(_end())
