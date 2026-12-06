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
import io.livekit.android.room.datatrack.DataPublishReliability
import io.livekit.android.room.track.Track
import io.livekit.android.room.track.screencapture.ScreenCaptureParams
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.flow.collect
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
private const val API="https://learn.orion13.us/api/backend"
private val BG=Color(0xFF10131B)
private val CARD=Color(0xFF202636)
private val ACCENT=Color(0xFF8757E8)
private val MUTED=Color(0xFFB7BDCA)

class ClassroomActivity:AppCompatActivity(){
 private var lessonId=""
 private var access=""
 private var server=""
 private var token=""
 private var role="student"
 private var title="Live classroom"
 private var afterMediaPermission:(()->Unit)?=null
 private var afterScreenCapture:((Intent)->Unit)?=null
 private val permissions=registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){g->
  val ok=g.values.any{it}||listOf(Manifest.permission.CAMERA,Manifest.permission.RECORD_AUDIO).any{ContextCompat.checkSelfPermission(this,it)==PackageManager.PERMISSION_GRANTED}
  if(ok) afterMediaPermission?.invoke() else Toast.makeText(this,"Permission denied. You can still watch.",Toast.LENGTH_LONG).show()
  afterMediaPermission=null
 }
 private val screenCapture=registerForActivityResult(ActivityResultContracts.StartActivityForResult()){r->
  val data=r.data
  if(r.resultCode==Activity.RESULT_OK && data!=null) afterScreenCapture?.invoke(data)
  afterScreenCapture=null
 }
 override fun onCreate(savedInstanceState:Bundle?){
  super.onCreate(savedInstanceState)
  lessonId=intent.getStringExtra("lesson_id").orEmpty();access=intent.getStringExtra("access_token").orEmpty()
  window.statusBarColor=android.graphics.Color.rgb(16,19,27);window.navigationBarColor=android.graphics.Color.rgb(16,19,27)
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
  val c=URL("$API/classrooms/lessons/$lessonId/join-token/").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=15000;c.readTimeout=20000;c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json");c.doOutput=true;c.outputStream.use{it.write("{}".toByteArray())}
  val code=c.responseCode;val b=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)error(JSONObject(b).optString("detail").ifBlank{"Join failed ($code)"})
  return JSONObject(b)
 }
 private fun askMedia(action:()->Unit){val p=listOf(Manifest.permission.RECORD_AUDIO,Manifest.permission.CAMERA).filter{ContextCompat.checkSelfPermission(this,it)!=PackageManager.PERMISSION_GRANTED}.toTypedArray();if(p.isEmpty())action() else {afterMediaPermission=action;permissions.launch(p)}}
 private fun askScreen(action:(Intent)->Unit){afterScreenCapture=action;val m=getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager;screenCapture.launch(m.createScreenCaptureIntent())}
 @Composable private fun RoomUI(room:Room){
  val tracks by rememberTracks(listOf(Track.Source.CAMERA,Track.Source.SCREEN_SHARE))
  val people by rememberParticipants()
  val media=rememberLocalMedia()
  var mic by remember{mutableStateOf(false)};var cam by remember{mutableStateOf(false)};var sharing by remember{mutableStateOf(false)}
  var invited by remember{mutableStateOf(false)};var speakingAllowed by remember{mutableStateOf(false)};var hand by remember{mutableStateOf(false)}
  var showPeople by remember{mutableStateOf(false)};var showChat by remember{mutableStateOf(false)}
  var draft by remember{mutableStateOf("")};var status by remember{mutableStateOf("Connected")}
  val isTeacher=role=="teacher"
  LaunchedEffect(room){room.events.collect{e->if(e is RoomEvent.DataReceived)runCatching{
   val p=JSONObject(e.data.toString(Charsets.UTF_8))
   if(p.optString("type")=="sciencehub-speaking-permission"&&p.optString("identity")==room.localParticipant.identity?.value){
    invited=p.optBoolean("allow");speakingAllowed=invited;status=if(invited)"Teacher invited you to participate" else "Speaking turn ended"
    if(!invited){runCatching{media.setMicrophoneEnabled(false)};runCatching{media.setCameraEnabled(false)};mic=false;cam=false}
   }
  }}}
  val screen=tracks.firstOrNull{it.source==Track.Source.SCREEN_SHARE}
  val teacherVideo=tracks.firstOrNull{it.source==Track.Source.CAMERA&&it.participant.identity!=room.localParticipant.identity}
  val self=tracks.firstOrNull{it.source==Track.Source.CAMERA&&it.participant.identity==room.localParticipant.identity}
  Column(Modifier.fillMaxSize().background(BG).padding(top=8.dp)){
   Row(Modifier.fillMaxWidth().padding(14.dp),verticalAlignment=Alignment.CenterVertically){
    Column(Modifier.weight(1f)){Text(title,color=Color.White,fontWeight=FontWeight.Bold);Text("LIVE  ·  "+people.size+" participants",color=Color(0xFF69D99A),style=MaterialTheme.typography.labelSmall)}
    TextButton(onClick={showPeople=true}){Text("People",color=Color.White)}
    TextButton(onClick={finish()}){Text("Leave",color=Color(0xFFFF7777))}
   }
   Box(Modifier.weight(1f).fillMaxWidth().padding(horizontal=10.dp).background(Color(0xFF080A10),RoundedCornerShape(16.dp)),contentAlignment=Alignment.Center){
    val main=screen?:teacherVideo
    if(main!=null)VideoTrackView(trackReference=main,modifier=Modifier.fillMaxSize(),room=room) else Column(horizontalAlignment=Alignment.CenterHorizontally){Text("LiveLearn classroom",color=Color.White);Text("Waiting for video or screen share",color=MUTED)}
    if(screen!=null)Text("SCREEN SHARING",Modifier.align(Alignment.TopStart).padding(10.dp).background(CARD,RoundedCornerShape(6.dp)).padding(8.dp),color=Color.White)
    if(self!=null&&screen!=null)VideoTrackView(trackReference=self,modifier=Modifier.align(Alignment.BottomEnd).padding(10.dp).size(110.dp,140.dp),room=room)
    Text(status,Modifier.align(Alignment.BottomStart).padding(10.dp).background(CARD,RoundedCornerShape(6.dp)).padding(8.dp),color=Color.White,style=MaterialTheme.typography.labelSmall)
   }
   LazyRow(Modifier.fillMaxWidth().height(112.dp).padding(8.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){
    items(tracks.filter{it.source==Track.Source.CAMERA}){t->Column(Modifier.width(112.dp).fillMaxHeight().background(CARD,RoundedCornerShape(8.dp))){VideoTrackView(trackReference=t,modifier=Modifier.weight(1f).fillMaxWidth(),room=room);Text(t.participant.name?:t.participant.identity?.value?:"Participant",Modifier.padding(4.dp),color=Color.White,style=MaterialTheme.typography.labelSmall,maxLines=1)}}
   }
   if(!isTeacher&&invited)Row(Modifier.fillMaxWidth().padding(8.dp).background(Color(0xFF342653),RoundedCornerShape(10.dp)).padding(8.dp),verticalAlignment=Alignment.CenterVertically){
    Text("Teacher invited you to participate",Modifier.weight(1f),color=Color.White)
    Button(onClick={askMedia{lifecycleScope.launch{try{if(ContextCompat.checkSelfPermission(this@ClassroomActivity,Manifest.permission.RECORD_AUDIO)==PackageManager.PERMISSION_GRANTED)mic=media.setMicrophoneEnabled(true);if(ContextCompat.checkSelfPermission(this@ClassroomActivity,Manifest.permission.CAMERA)==PackageManager.PERMISSION_GRANTED)cam=media.setCameraEnabled(true);invited=false;status="You joined the discussion"}catch(e:Exception){status=e.message?:"Device error"}}}}){Text("Accept")}
   }
   Row(Modifier.fillMaxWidth().padding(vertical=12.dp),horizontalArrangement=Arrangement.SpaceEvenly){
    ButtonControl(if(mic)"Mic on" else "Mic off",mic){if(!isTeacher&&!invited)status="Wait for the teacher's invitation" else askMedia{lifecycleScope.launch{mic=media.setMicrophoneEnabled(!mic)}}}
    ButtonControl(if(cam)"Cam on" else "Cam off",cam){if(!isTeacher&&!invited)status="Wait for the teacher's invitation" else askMedia{lifecycleScope.launch{cam=media.setCameraEnabled(!cam)}}}
    ButtonControl(if(sharing)"Stop" else "Share",sharing){if(!isTeacher&&!speakingAllowed)status="Wait for the teacher to grant participation first" else if(sharing)lifecycleScope.launch{media.setScreenShareEnabled(false);sharing=false} else askScreen{d->lifecycleScope.launch{try{media.setScreenShareEnabled(true,ScreenCaptureParams(d));sharing=true}catch(e:Exception){status=e.message?:"Screen sharing failed"}}}}
    ButtonControl(if(hand)"Hand down" else "Raise hand",hand){hand=!hand;lifecycleScope.launch{room.localParticipant.publishData(JSONObject().put("type","livelearn-hand-raise").put("raised",hand).toString().toByteArray(),DataPublishReliability.RELIABLE)}}
    ButtonControl("Chat",false){showChat=true}
   }
  }
  if(showPeople)AlertDialog(onDismissRequest={showPeople=false},title={Text("Participants · "+people.size)},text={Column{people.forEach{p->Row(verticalAlignment=Alignment.CenterVertically){Text(p.name?:p.identity?.value?:"Participant",Modifier.weight(1f));if(isTeacher&&p.identity!=room.localParticipant.identity)TextButton(onClick={val id=p.identity?.value?:return@TextButton;lifecycleScope.launch(Dispatchers.IO){grant(id);withContext(Dispatchers.Main){room.localParticipant.publishData(JSONObject().put("type","sciencehub-speaking-permission").put("identity",id).put("allow",true).toString().toByteArray(),DataPublishReliability.RELIABLE);status="Invitation sent"}}}){Text("Invite")}}}}},confirmButton={TextButton(onClick={showPeople=false}){Text("Close")}})
  if(showChat)AlertDialog(onDismissRequest={showChat=false},title={Text("Classroom message")},text={OutlinedTextField(value=draft,onValueChange={draft=it},label={Text("Message")})},confirmButton={TextButton(onClick={val s=draft.trim();if(s.isNotEmpty())lifecycleScope.launch{room.localParticipant.publishData(JSONObject().put("type","livelearn-private-message").put("text",s).toString().toByteArray(),DataPublishReliability.RELIABLE)};draft="";showChat=false}){Text("Send")}},dismissButton={TextButton(onClick={showChat=false}){Text("Cancel")}})
 }
 @Composable private fun ButtonControl(label:String,active:Boolean,click:()->Unit){Column(horizontalAlignment=Alignment.CenterHorizontally,modifier=Modifier.clickable(onClick=click).padding(horizontal=2.dp)){Box(Modifier.size(44.dp).background(if(active)ACCENT else CARD,CircleShape),contentAlignment=Alignment.Center){Text(label.take(1),color=Color.White,fontWeight=FontWeight.Bold)};Text(label,color=MUTED,style=MaterialTheme.typography.labelSmall)}}
 private fun grant(identity:String){
  val c=URL("$API/classrooms/lessons/$lessonId/participants/speaking-permission/").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=10000;c.readTimeout=15000;c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json");c.doOutput=true
  c.outputStream.use{it.write(JSONObject().put("participant_identity",identity).put("allow",true).toString().toByteArray())}
  val code=c.responseCode;val b=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)error(JSONObject(b).optString("detail").ifBlank{"Could not invite participant"})
 }
}
