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
    server_url, key, secret = _livekit_credentials()
    client = api.LiveKitAPI(server_url, key, secret)
    try:
        await client.room.create_room(api.CreateRoomRequest(name=room_name, empty_timeout=600, max_participants=100))
    except Exception as exc:
        # A concurrent join may have created the same room. Confirm it exists
        # before treating the operation as successful.
        rooms = await client.room.list_rooms(api.ListRoomsRequest(names=[room_name]))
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
    server_url, key, secret = _livekit_credentials()
    grants = api.VideoGrants(
        room_join=True,
        room=meeting.room_name,
        can_publish=True,
        can_subscribe=True,
        can_publish_data=True,
        room_admin=is_teacher,
    )
    token = api.AccessToken(key, secret).with_identity(str(user.pk)).with_name(user.get_full_name() or user.email).with_grants(grants).to_jwt()
    return {"provider": "livekit", "server_url": server_url, "room_name": meeting.room_name, "token": token}
