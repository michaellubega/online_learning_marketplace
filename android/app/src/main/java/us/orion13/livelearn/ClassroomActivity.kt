package us.orion13.livelearn
import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.widget.Toast
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import io.livekit.android.compose.local.RoomScope
import io.livekit.android.compose.state.rememberLocalMedia
import io.livekit.android.compose.state.rememberParticipants
import io.livekit.android.compose.state.rememberTracks
import io.livekit.android.compose.ui.VideoTrackView
import io.livekit.android.events.RoomEvent
import io.livekit.android.room.Room
import io.livekit.android.room.track.Track
import io.livekit.android.room.track.screencapture.ScreenCaptureParams
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import io.livekit.android.events.collect
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
private val BG=Color(0xFF08120E)
private val CARD=Color(0xFF15251E)
private val ACCENT=Color(0xFF176B52)
private val MUTED=Color(0xFFB9C8C1)
private val LIME=Color(0xFFC8F169)

@OptIn(io.livekit.android.annotations.Beta::class)
class ClassroomActivity:AppCompatActivity(){
 private var lessonId=""
 private var access=""
 private var refresh=""
 private var server=""
 private var token=""
 private var role="student"
 private var title="Live classroom"
 private var afterMediaPermission:(()->Unit)?=null
 private var requestedMediaPermission:String?=null
 private var afterScreenCapture:((Intent)->Unit)?=null
 private val permissions=registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){g->
  val requested=requestedMediaPermission
  val ok=requested!=null && (g[requested]==true || ContextCompat.checkSelfPermission(this,requested)==PackageManager.PERMISSION_GRANTED)
  if(ok) afterMediaPermission?.invoke() else Toast.makeText(this,"Permission denied. You can still watch.",Toast.LENGTH_LONG).show()
  afterMediaPermission=null
  requestedMediaPermission=null
 }
 private val screenCapture=registerForActivityResult(ActivityResultContracts.StartActivityForResult()){r->
  val data=r.data
  if(r.resultCode==Activity.RESULT_OK && data!=null) afterScreenCapture?.invoke(data)
  afterScreenCapture=null
 }
 override fun onCreate(savedInstanceState:Bundle?){
  super.onCreate(savedInstanceState)
  lessonId=intent.getStringExtra("lesson_id").orEmpty();access=intent.getStringExtra("access_token").orEmpty();refresh=intent.getStringExtra("refresh_token").orEmpty()
  window.statusBarColor=android.graphics.Color.rgb(8,18,14);window.navigationBarColor=android.graphics.Color.rgb(8,18,14)
  androidx.core.view.WindowCompat.getInsetsController(window,window.decorView).let{it.isAppearanceLightStatusBars=false;it.isAppearanceLightNavigationBars=false}
  window.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
  lifecycleScope.launch{try{
   val d=withContext(Dispatchers.IO){join()}
   server=d.optString("server_url");token=d.optString("token");role=d.optString("role","student")
   title=d.optJSONObject("lesson")?.optString("title").orEmpty().ifBlank{"Live classroom"}
   check(server.isNotBlank()&&token.isNotBlank()){"Missing video credentials"}
   setContent{MaterialTheme(colorScheme=darkColorScheme(primary=ACCENT,background=BG,surface=CARD,onSurface=Color.White)){RoomScope(url=server,token=token,audio=false,video=false){room->RoomUI(room)}}}
  }catch(e:Exception){setContent{MaterialTheme(colorScheme=darkColorScheme()){Column(Modifier.fillMaxSize().background(BG).padding(24.dp),verticalArrangement=Arrangement.Center){Text("Unable to join classroom",color=Color.White);Text(e.message?: "Connection failed",color=MUTED);Button(onClick={finish()}){Text("Go back")}}}}}}
 }
 private fun join():JSONObject{
  var response=postJoin()
  if(response.first==401 && refresh.isNotBlank() && refreshAccess())response=postJoin()
  val code=response.first;val b=response.second
  if(code !in 200..299)error(runCatching{JSONObject(b).optString("detail")}.getOrNull().orEmpty().ifBlank{"Join failed ($code)"})
  return JSONObject(b)
 }
 private fun postJoin():Pair<Int,String>{
  val c=URL("$API/classrooms/lessons/$lessonId/join-token/").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=15000;c.readTimeout=20000;c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json");c.doOutput=true;c.outputStream.use{it.write("{}".toByteArray())}
  val code=c.responseCode;val b=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  return code to b
 }
 private fun refreshAccess():Boolean=try{
  val c=URL("$API/auth/token/refresh/").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=15000;c.readTimeout=20000;c.setRequestProperty("Accept","application/json");c.setRequestProperty("Content-Type","application/json");c.doOutput=true
  c.outputStream.use{it.write(JSONObject().put("refresh",refresh).toString().toByteArray())}
  val code=c.responseCode;val b=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)false else{
   val d=JSONObject(b);val next=d.optString("access")
   if(next.isBlank())false else{access=next;val r=d.optString("refresh");if(r.isNotBlank())refresh=r;getSharedPreferences("livelearn_session",MODE_PRIVATE).edit().putString("access",access).putString("refresh",refresh).apply();true}
  }
 }catch(e:Exception){false}
 private fun askMedia(permission:String,action:()->Unit){if(ContextCompat.checkSelfPermission(this,permission)==PackageManager.PERMISSION_GRANTED)action() else {afterMediaPermission=action;requestedMediaPermission=permission;permissions.launch(arrayOf(permission))}}
 private fun askScreen(action:(Intent)->Unit){afterScreenCapture=action;val m=getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager;screenCapture.launch(m.createScreenCaptureIntent())}
 @Composable private fun RoomUI(room:Room){
  val tracks by rememberTracks(listOf(Track.Source.CAMERA,Track.Source.SCREEN_SHARE))
  val people by rememberParticipants()
  val media=rememberLocalMedia()
  var mic by remember{mutableStateOf(false)};var cam by remember{mutableStateOf(false)};var sharing by remember{mutableStateOf(false)}
  var invited by remember{mutableStateOf(false)};var speakingAllowed by remember{mutableStateOf(false)};var hand by remember{mutableStateOf(false)}
  var showPeople by remember{mutableStateOf(false)};var showChat by remember{mutableStateOf(false)}
  val authorizedParticipants=remember{mutableStateListOf<String>()}
  var draft by remember{mutableStateOf("")};var status by remember{mutableStateOf("Connected")}
  var chatMessages by remember{mutableStateOf(listOf<JSONObject>())};var chatBusy by remember{mutableStateOf(false)}
  val isTeacher=role=="teacher"
  LaunchedEffect(showChat){if(showChat){chatBusy=true;lifecycleScope.launch(Dispatchers.IO){try{val result=chatRequest("GET");val arr=result.optJSONArray("messages")?:JSONArray();val list=(0 until arr.length()).map{arr.getJSONObject(it)};withContext(Dispatchers.Main){chatMessages=list;chatBusy=false}}catch(e:Exception){withContext(Dispatchers.Main){status=e.message?:"Could not load chat";chatBusy=false}}}}}
  LaunchedEffect(room){room.events.collect{e->if(e is RoomEvent.DataReceived)runCatching{
   val p=JSONObject(e.data.toString(Charsets.UTF_8))
   if(p.optString("type")=="sciencehub-speaking-permission"&&p.optString("identity")==room.localParticipant.identity?.value){
    invited=p.optBoolean("allow");speakingAllowed=invited;status=if(invited)"Teacher invited you to participate" else "Speaking turn ended"
    if(!invited){runCatching{media.setMicrophoneEnabled(false)};runCatching{media.setCameraEnabled(false)};runCatching{media.setScreenShareEnabled(false)};mic=false;cam=false;sharing=false}
   }
  }}}
  val screen=tracks.firstOrNull{it.source==Track.Source.SCREEN_SHARE && it.participant.identity!=room.localParticipant.identity}
  val localScreenSharing=tracks.any{it.source==Track.Source.SCREEN_SHARE && it.participant.identity==room.localParticipant.identity}
  val teacherVideo=tracks.firstOrNull{it.source==Track.Source.CAMERA&&it.participant.identity!=room.localParticipant.identity}
  val self=tracks.firstOrNull{it.source==Track.Source.CAMERA&&it.participant.identity==room.localParticipant.identity}
  Column(Modifier.fillMaxSize().background(BG).padding(top=8.dp)){
   Row(Modifier.fillMaxWidth().padding(14.dp),verticalAlignment=Alignment.CenterVertically){
    Column(Modifier.weight(1f)){Text(title,color=Color.White,fontWeight=FontWeight.Bold);Text("LIVE  ·  "+people.size+" participants",color=LIME,style=MaterialTheme.typography.labelSmall)}
    TextButton(onClick={showPeople=true}){Text("People",color=Color.White)}
    TextButton(onClick={finish()}){Text("Leave",color=Color(0xFFFF7777))}
   }
   Box(Modifier.weight(1f).fillMaxWidth().padding(horizontal=10.dp).background(Color(0xFF080A10),RoundedCornerShape(16.dp)),contentAlignment=Alignment.Center){
    val main=screen?:teacherVideo
    if(main!=null)VideoTrackView(trackReference=main,modifier=Modifier.fillMaxSize(),room=room) else Column(horizontalAlignment=Alignment.CenterHorizontally){Text("LiveLearn classroom",color=Color.White);Text("Waiting for video or screen share",color=MUTED)}
    if(screen!=null)Text("SCREEN SHARING",Modifier.align(Alignment.TopStart).padding(10.dp).background(CARD,RoundedCornerShape(6.dp)).padding(8.dp),color=Color.White)
    if(localScreenSharing)Column(Modifier.align(Alignment.Center).padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally){Text("You are sharing your screen",color=Color.White,fontWeight=FontWeight.Bold);Text("Your own screen feed is hidden here to prevent a feedback loop.",color=MUTED)}
    if(self!=null)VideoTrackView(trackReference=self,modifier=Modifier.align(Alignment.BottomEnd).padding(10.dp).size(110.dp,140.dp),room=room)
    Text(status,Modifier.align(Alignment.BottomStart).padding(10.dp).background(CARD,RoundedCornerShape(6.dp)).padding(8.dp),color=Color.White,style=MaterialTheme.typography.labelSmall)
   }
   LazyRow(Modifier.fillMaxWidth().height(112.dp).padding(8.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){
    items(tracks.filter{it.source==Track.Source.CAMERA && it.participant.identity!=room.localParticipant.identity}){t->Column(Modifier.width(112.dp).fillMaxHeight().background(CARD,RoundedCornerShape(8.dp))){VideoTrackView(trackReference=t,modifier=Modifier.weight(1f).fillMaxWidth(),room=room);Text(t.participant.name?:t.participant.identity?.value?:"Participant",Modifier.padding(4.dp),color=Color.White,style=MaterialTheme.typography.labelSmall,maxLines=1)}}
   }
   if(!isTeacher&&invited)Row(Modifier.fillMaxWidth().padding(8.dp).background(Color(0xFF14382B),RoundedCornerShape(10.dp)).padding(8.dp),verticalAlignment=Alignment.CenterVertically){
    Text("Teacher invited you to participate",Modifier.weight(1f),color=Color.White)
    Button(onClick={askMedia(Manifest.permission.RECORD_AUDIO){lifecycleScope.launch{try{media.setMicrophoneEnabled(true);mic=true;invited=false;status="You joined the discussion. Turn on your camera when ready."}catch(e:Exception){status=e.message?:"Microphone error"}}}}){Text("Accept")}
   }
   Row(Modifier.fillMaxWidth().padding(vertical=12.dp),horizontalArrangement=Arrangement.SpaceEvenly){
    ButtonControl(if(mic)"Mic on" else "Mic off",mic){if(!isTeacher&&!invited)status="Wait for the teacher's invitation" else askMedia(Manifest.permission.RECORD_AUDIO){lifecycleScope.launch{media.setMicrophoneEnabled(!mic);mic=!mic}}}
    ButtonControl(if(cam)"Cam on" else "Cam off",cam){if(!isTeacher&&!invited)status="Wait for the teacher's invitation" else askMedia(Manifest.permission.CAMERA){lifecycleScope.launch{media.setCameraEnabled(!cam);cam=!cam}}}
    ButtonControl(if(sharing)"Stop" else "Share",sharing){if(!isTeacher&&!speakingAllowed)status="Wait for the teacher to grant participation first" else if(sharing)lifecycleScope.launch{media.setScreenShareEnabled(false);sharing=false} else askScreen{d->lifecycleScope.launch{try{media.setScreenShareEnabled(true,ScreenCaptureParams(d));sharing=true}catch(e:Exception){status=e.message?:"Screen sharing failed"}}}}
    ButtonControl(if(hand)"Hand down" else "Raise hand",hand){hand=!hand;lifecycleScope.launch{room.localParticipant.publishData(JSONObject().put("type","livelearn-hand-raise").put("raised",hand).toString().toByteArray())}}
    ButtonControl("Chat",false){showChat=true}
   }
  }
  if(showPeople)AlertDialog(onDismissRequest={showPeople=false},title={Text("Participants · "+people.size)},text={Column{people.forEach{p->Row(verticalAlignment=Alignment.CenterVertically){Text(p.name?:p.identity?.value?:"Participant",Modifier.weight(1f));if(isTeacher&&p.identity!=room.localParticipant.identity)TextButton(onClick={val id=p.identity?.value?:return@TextButton;val allow=!authorizedParticipants.contains(id);lifecycleScope.launch(Dispatchers.IO){try{grant(id,allow);withContext(Dispatchers.Main){if(allow){if(!authorizedParticipants.contains(id))authorizedParticipants.add(id)}else authorizedParticipants.remove(id);room.localParticipant.publishData(JSONObject().put("type","sciencehub-speaking-permission").put("identity",id).put("allow",allow).toString().toByteArray());status=if(allow)"Invitation sent" else "Participation permission revoked"}}catch(e:Exception){withContext(Dispatchers.Main){status=e.message?:"Could not update participant permission"}}}}){Text(if(authorizedParticipants.contains(p.identity?.value.orEmpty()))"Revoke" else "Invite")}}}}},confirmButton={TextButton(onClick={showPeople=false}){Text("Close")}})
  if(showChat)AlertDialog(onDismissRequest={showChat=false},title={Text("Classroom chat")},text={Column(Modifier.heightIn(min=180.dp,max=420.dp)){LazyColumn(Modifier.weight(1f,true)){items(chatMessages){m->Column(Modifier.fillMaxWidth().padding(vertical=5.dp)){Text(m.optString("sender_name","Participant"),color=Color(0xFFC8F169),style=MaterialTheme.typography.labelSmall);Text(m.optString("text"),color=Color.White);Text(m.optString("created_at"),color=MUTED,style=MaterialTheme.typography.labelSmall)}}};OutlinedTextField(value=draft,onValueChange={draft=it},modifier=Modifier.fillMaxWidth(),label={Text("Message everyone")},enabled=!chatBusy)}},confirmButton={TextButton(enabled=!chatBusy,onClick={val s=draft.trim();if(s.isNotEmpty()){chatBusy=true;lifecycleScope.launch(Dispatchers.IO){try{chatRequest("POST",JSONObject().put("text",s).put("kind","public"));val result=chatRequest("GET");val arr=result.optJSONArray("messages")?:JSONArray();val list=(0 until arr.length()).map{arr.getJSONObject(it)};withContext(Dispatchers.Main){chatMessages=list;draft="";chatBusy=false}}catch(e:Exception){withContext(Dispatchers.Main){status=e.message?:"Message could not be sent";chatBusy=false}}}}}){Text(if(chatBusy)"Sending…" else "Send")}},dismissButton={TextButton(onClick={showChat=false}){Text("Close")}})
 }
 @Composable private fun ButtonControl(label:String,active:Boolean,click:()->Unit){Column(horizontalAlignment=Alignment.CenterHorizontally,modifier=Modifier.clickable(onClick=click).padding(horizontal=2.dp)){Box(Modifier.size(44.dp).background(if(active)ACCENT else CARD,CircleShape),contentAlignment=Alignment.Center){Text(label.take(1),color=Color.White,fontWeight=FontWeight.Bold)};Text(label,color=MUTED,style=MaterialTheme.typography.labelSmall)}}
 private fun chatRequest(method:String,body:JSONObject?=null):JSONObject{
  val c=URL("$API/classrooms/lessons/$lessonId/messages/").openConnection() as HttpURLConnection
  c.requestMethod=method;c.connectTimeout=10000;c.readTimeout=15000;c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Accept","application/json")
  if(body!=null){c.setRequestProperty("Content-Type","application/json");c.doOutput=true;c.outputStream.use{it.write(body.toString().toByteArray())}}
  val code=c.responseCode;val stream=if(code in 200..299)c.inputStream else c.errorStream;val raw=stream.bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)error(runCatching{JSONObject(raw).optString("detail")}.getOrNull().orEmpty().ifBlank{"Chat request failed ($code)"})
  return JSONObject(raw)
 }
 private fun grant(identity:String,allow:Boolean){
  val c=URL("$API/classrooms/lessons/$lessonId/participants/speaking-permission/").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=10000;c.readTimeout=15000;c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json");c.doOutput=true
  c.outputStream.use{it.write(JSONObject().put("participant_identity",identity).put("allow",allow).toString().toByteArray())}
  val code=c.responseCode;val b=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)error(JSONObject(b).optString("detail").ifBlank{"Could not invite participant"})
 }
}
