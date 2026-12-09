package us.orion13.livelearn
import android.Manifest
import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.Chat
import androidx.compose.material.icons.filled.Forum
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.FrontHand
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.MicOff
import androidx.compose.material.icons.filled.People
import androidx.compose.material.icons.filled.ScreenShare
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Videocam
import androidx.compose.material.icons.filled.VideocamOff
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import io.livekit.android.compose.local.RoomScope
import io.livekit.android.compose.state.rememberLocalMedia
import io.livekit.android.compose.state.rememberParticipants
import io.livekit.android.compose.state.rememberTracks
import io.livekit.android.compose.ui.VideoTrackView
import io.livekit.android.events.RoomEvent
import io.livekit.android.RoomOptions
import io.livekit.android.room.Room
import io.livekit.android.room.track.LocalAudioTrackOptions
import io.livekit.android.room.track.Track
import io.livekit.android.room.track.LocalVideoTrack
import io.livekit.android.room.track.CameraPosition
import io.livekit.android.room.track.screencapture.ScreenCaptureParams
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import io.livekit.android.events.collect
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
private val BG=Color(0xFF070A12)
private val CARD=Color(0xFF111827)
private val ACCENT=Color(0xFF7C3AED)
private val MUTED=Color(0xFF9AA2B6)
private val LIME=Color(0xFFC8F169)

@Composable
private fun NetworkSignalBars(quality:String){
 val normalized=quality.lowercase()
 val active=when(normalized){"excellent"->4;"good"->3;"poor"->2;"lost"->0;else->1}
 val color=when(normalized){"excellent","good"->Color(0xFF4ADE80);"poor"->Color(0xFFFBBF24);"lost"->Color(0xFFEF4444);else->Color(0xFF94A3B8)}
 Row(verticalAlignment=Alignment.Bottom,horizontalArrangement=Arrangement.spacedBy(2.dp),modifier=Modifier.height(16.dp).padding(vertical=1.dp)){
  listOf(5,8,11,14).forEachIndexed{index,height->
   Box(Modifier.width(3.dp).height(height.dp).clip(RoundedCornerShape(topStart=2.dp,topEnd=2.dp)).background(if(index<active)color else Color(0xFF475569)))
  }
 }
}

// Use canonical, non-slash API paths. The hosted proxy answers trailing-slash
// requests with an HTTP 308 redirect, and HttpURLConnection cannot replay a
// POST body across that redirect, so every classroom call would fail.
private fun apiUrl(path:String):URL=URL(API+"/"+path.trim('/'))

@OptIn(io.livekit.android.annotations.Beta::class)
class ClassroomActivity:AppCompatActivity(){
 private var lessonId=""
 private var access=""
 private var refresh=""
 private var server=""
 private var token=""
 private var role="student"
 private var title="Live classroom"
 private var teacherIdentity=""
 private var afterMediaPermission:(()->Unit)?=null
 private var requestedMediaPermission:String?=null
 private var afterScreenCapture:((Intent)->Unit)?=null
 private fun startMicrophoneForegroundService(){
  ContextCompat.startForegroundService(this,Intent(this,LiveLearnMicrophoneService::class.java))
 }
 private fun stopMicrophoneForegroundService(){
  stopService(Intent(this,LiveLearnMicrophoneService::class.java))
 }
 override fun onDestroy(){
  stopMicrophoneForegroundService()
  super.onDestroy()
 }
 private val permissions=registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()){g->
  val requested=requestedMediaPermission
  val ok=requested!=null && (g[requested]==true || ContextCompat.checkSelfPermission(this,requested)==PackageManager.PERMISSION_GRANTED)
  if(ok) afterMediaPermission?.invoke() else Toast.makeText(this,"Permission denied; you can watch.",Toast.LENGTH_LONG).show()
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
  setContent {
   MaterialTheme(colorScheme=darkColorScheme(primary=ACCENT,background=BG,surface=CARD,onSurface=Color.White)) {
    Column(Modifier.fillMaxSize().background(BG).padding(24.dp),verticalArrangement=Arrangement.Center,horizontalAlignment=Alignment.CenterHorizontally) {
     Text("Recording notice",color=Color(0xFFFFD27A),fontWeight=FontWeight.ExtraBold,style=MaterialTheme.typography.titleMedium)
     Spacer(Modifier.height(8.dp))
     Text("Recording saved to the lesson library.",color=Color(0xFFFFE7B3),style=MaterialTheme.typography.bodyMedium)
     Spacer(Modifier.height(18.dp))
     CircularProgressIndicator(color=ACCENT)
     Spacer(Modifier.height(8.dp))
     Text("Connecting…",color=MUTED,style=MaterialTheme.typography.bodySmall)
    }
   }
  }
  lifecycleScope.launch{try{
   val d=withContext(Dispatchers.IO){join()}
   server=d.optString("server_url");token=d.optString("token");role=d.optString("role","student");teacherIdentity=d.optString("teacher_identity")
   title=d.optJSONObject("lesson")?.optString("title").orEmpty().ifBlank{"Live classroom"}
   check(server.isNotBlank()&&token.isNotBlank()){"Missing video credentials"}
   setContent{MaterialTheme(colorScheme=darkColorScheme(primary=ACCENT,background=BG,surface=CARD,onSurface=Color.White)){RoomScope(url=server.trim(),token=token.trim(),audio=false,video=false,connect=true,roomOptions=RoomOptions(adaptiveStream=true,dynacast=true,audioTrackCaptureDefaults=LocalAudioTrackOptions(noiseSuppression=true,echoCancellation=true,autoGainControl=true,highPassFilter=true,typingNoiseDetection=true)),onConnected={Toast.makeText(this@ClassroomActivity,"Connected",Toast.LENGTH_SHORT).show();if(role=="student")askMedia(Manifest.permission.RECORD_AUDIO){}},onError={_,error->runOnUiThread{Toast.makeText(this@ClassroomActivity,"LiveKit connection failed: ${error?.message ?: "Check your internet connection"}",Toast.LENGTH_LONG).show()}}){room->RoomUI(room)}}}
  }catch(e:Exception){
   val reason=e.message.orEmpty()
   if(reason.startsWith("PAYMENT_REQUIRED:")){
    setContent{MaterialTheme(colorScheme=darkColorScheme(primary=ACCENT,background=BG,surface=CARD,onSurface=Color.White)){SubscriptionRequiredPrompt(onViewPlans={
     startActivity(
      Intent(this@ClassroomActivity,MainActivity::class.java)
       .putExtra("open_plans",true)
       .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
     )
     finish()
    },onBack={finish()})}}
   }else{
    val detail=reason.removePrefix("PAYMENT_REQUIRED:").trim()
    val heading=when{
     detail.contains("ended",true)->"Class ended"
     detail.contains("join window",true)->"Not open yet"
     detail.contains("waiting room",true)->"Waiting for teacher"
     detail.contains("subscription",true)||detail.contains("VIP",true)->"Plan required"
     else->"Unable to join classroom"
    }
    val body=when{
     detail.contains("join window",true)->"Opens 15 minutes before class."
     detail.contains("waiting room",true)->"$detail\n\nKeep this screen open and ask the teacher to admit you."
     detail.contains("ended",true)->"Class link expired. Check Live."
     detail.isBlank()->"Connection failed. Check internet."
     else->detail
    }
    setContent{MaterialTheme(colorScheme=darkColorScheme()){Column(Modifier.fillMaxSize().background(BG).padding(24.dp),verticalArrangement=Arrangement.Center){Text(heading,color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleLarge);Spacer(Modifier.height(10.dp));Text(body,color=MUTED);Spacer(Modifier.height(20.dp));Button(onClick={finish()}){Text("Go back")}}}}
   }
  }}
 }
 private fun join():JSONObject{
  var response=postJoin()
  if(response.first==401 && refresh.isNotBlank() && refreshAccess())response=postJoin()
  val code=response.first;val b=response.second
  if(code !in 200..299){
   val detail=runCatching{JSONObject(b).optString("detail")}.getOrNull().orEmpty()
   val subscriptionDenied = detail.contains("active subscription",true) || detail.contains("VIP entitlement",true) || detail.contains("subscription required",true) || detail.contains("paid lesson",true)
   if(code==403 && subscriptionDenied){
    error("PAYMENT_REQUIRED: $detail")
   }
   if(code==403 && detail.isBlank()) error("You can't join this class yet.")
   error(detail.ifBlank{"Join failed (HTTP $code). Please try again."})
  }
  return JSONObject(b)
 }
 private fun postJoin():Pair<Int,String>{
  var target=apiUrl("classrooms/lessons/$lessonId/join-token")
  try{
   // The proxy can still answer with 307/308. Follow those while keeping the
   // POST method and body, which HttpURLConnection does not do on its own.
   repeat(4){
    val c=target.openConnection() as HttpURLConnection
    c.instanceFollowRedirects=false
    c.requestMethod="POST"
    c.connectTimeout=20000
    c.readTimeout=30000
    c.setRequestProperty("Accept","application/json")
    c.setRequestProperty("Authorization","Bearer $access")
    c.setRequestProperty("Content-Type","application/json")
    c.doOutput=true
    c.outputStream.use{it.write("{}".toByteArray(Charsets.UTF_8))}
    val code=c.responseCode
    val location=c.getHeaderField("Location")
    val stream=if(code in 200..299)c.inputStream else c.errorStream
    val body=stream?.bufferedReader()?.use{it.readText()}.orEmpty()
    c.disconnect()
    if(code in 300..399 && !location.isNullOrBlank()){
     target=URL(target,location)
     return@repeat
    }
    if(body.isBlank() && code !in 200..299) error("Classroom service returned HTTP $code without an error message.")
    return code to body
   }
   throw IllegalStateException("The classroom service kept redirecting. Please try again.")
  }catch(e:java.net.SocketTimeoutException){
   throw IllegalStateException("Timed out. Check connection.",e)
  }catch(e:java.net.UnknownHostException){
   throw IllegalStateException("Can't reach server. Check internet.",e)
  }catch(e:java.io.IOException){
   throw IllegalStateException("Network error while requesting classroom access: ${e.localizedMessage ?: e.javaClass.simpleName}",e)
  }
 }
 private fun refreshAccess():Boolean=try{
  val c=apiUrl("auth/token/refresh").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=15000;c.readTimeout=20000;c.setRequestProperty("Accept","application/json");c.setRequestProperty("Content-Type","application/json");c.doOutput=true
  c.outputStream.use{it.write(JSONObject().put("refresh",refresh).toString().toByteArray())}
  val code=c.responseCode;val b=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)false else{
   val d=JSONObject(b);val next=d.optString("access")
   if(next.isBlank())false else{access=next;val r=d.optString("refresh");if(r.isNotBlank())refresh=r;getSharedPreferences("livelearn_session",MODE_PRIVATE).edit().putString("access",access).putString("refresh",refresh).apply();true}
  }
 }catch(e:Exception){false}
 private fun setImmersiveLandscape(enabled:Boolean){
  requestedOrientation=if(enabled)ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE else ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
  val controller=WindowInsetsControllerCompat(window,window.decorView)
  if(enabled)controller.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars())
  else controller.show(androidx.core.view.WindowInsetsCompat.Type.systemBars())
 }
 private fun askMedia(permission:String,action:()->Unit){if(ContextCompat.checkSelfPermission(this,permission)==PackageManager.PERMISSION_GRANTED)action() else {afterMediaPermission=action;requestedMediaPermission=permission;permissions.launch(arrayOf(permission))}}
 private fun askScreen(action:(Intent)->Unit){afterScreenCapture=action;val m=getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager;screenCapture.launch(m.createScreenCaptureIntent())}
 @Composable private fun RoomUI(room:Room){
  val tracks by rememberTracks(listOf(Track.Source.CAMERA,Track.Source.SCREEN_SHARE))
  val people by rememberParticipants()
  var subscribedIdentities by remember{mutableStateOf<Set<String>>(emptySet())}
  val speakingParticipants=remember{mutableStateListOf<String>()}
  val initializedSpeakingIdentities=remember{mutableStateListOf<String>()}
  LaunchedEffect(people.map{it.identity?.value.orEmpty()}) {
   val identities=people.mapNotNull{it.identity?.value?.takeIf{value->value.isNotBlank()&&value.matches(Regex("[0-9a-fA-F-]{36}"))}}
   if(role=="student") identities.forEach{identity->
    if(!initializedSpeakingIdentities.contains(identity)){
     initializedSpeakingIdentities.add(identity)
     if(!speakingParticipants.contains(identity))speakingParticipants.add(identity)
    }
   }
   while(true){
    subscribedIdentities=withContext(Dispatchers.IO){fetchSubscribedIdentities(identities)}
    delay(30000)
   }
  }
  // Keep the mic unpublished on join. When a user is allowed to speak, RoomOptions above
  // applies LiveKit voice processing: echo cancellation, noise suppression, AGC and high-pass filtering.
  val media=rememberLocalMedia()
  var mic by remember{mutableStateOf(false)}
  var cam by remember{mutableStateOf(false)}
  var sharing by remember{mutableStateOf(false)}
  var pendingMediaSwitch by remember{mutableStateOf<String?>(null)}
  var invited by remember{mutableStateOf(role=="student")}
  var speakingAllowed by remember{mutableStateOf(role=="student")}
  var hand by remember{mutableStateOf(false)}
  val raisedHands=remember{mutableStateListOf<String>()}
  var latestReaction by remember{mutableStateOf("")}
  val reactionFeed = remember { mutableStateListOf<Triple<String, String, Long>>() }
  fun addReaction(name: String, emoji: String) {
   val reactionId = System.nanoTime()
   if (reactionFeed.size >= 6) reactionFeed.removeAt(0)
   reactionFeed.add(Triple(name, emoji, reactionId))
   lifecycleScope.launch {
    delay(4000)
    reactionFeed.removeAll { it.third == reactionId }
   }
  }
  var showReactionPicker by remember{mutableStateOf(false)}
  var showPeople by remember{mutableStateOf(false)}
  var showChat by remember{mutableStateOf(false)}
  var chatEnabled by remember{mutableStateOf(true)}
  var immersiveScreen by remember{mutableStateOf(false)}
  var draft by remember{mutableStateOf("")}
  var chatKind by remember{mutableStateOf("public")}
  var showChatActions by remember{mutableStateOf(false)}
  val keyboard=LocalSoftwareKeyboardController.current
  val chatMessages=remember{mutableStateListOf<String>()}
  var status by remember{mutableStateOf("Connected")}
  LaunchedEffect(status) {
   if(status=="You can speak. Unmute to talk.") {
    delay(4000)
    if(status=="You can speak. Unmute to talk.") status="Connected"
   }
  }
  var networkQuality by remember{mutableStateOf(room.localParticipant.connectionQuality.name.lowercase())}
  // Do not render this device's own screen-capture track. Showing it inside the
  // classroom that is being captured creates an infinite video feedback loop.
  // Other participants still receive and render the teacher's remote screen track.
  val screen=tracks.firstOrNull{it.source==Track.Source.SCREEN_SHARE&&it.participant.identity!=room.localParticipant.identity}
  var screenShareMessage by remember{mutableStateOf<Pair<String,String>?>(null)}
  var lastSeenMessageId by remember{mutableStateOf<String?>(null)}
  var hasLoadedMessages by remember{mutableStateOf(false)}

  // Classroom chat is stored by the backend, not only broadcast as a LiveKit packet.
  LaunchedEffect(lessonId,screen){
   while(true){
    try{
     val result=withContext(Dispatchers.IO){
      val c=apiUrl("classrooms/lessons/$lessonId/messages").openConnection() as HttpURLConnection
      c.requestMethod="GET"
      c.connectTimeout=10000
      c.readTimeout=15000
      c.setRequestProperty("Accept","application/json")
      c.setRequestProperty("Authorization","Bearer $access")
      try{
       val code=c.responseCode
       val stream=if(code in 200..299)c.inputStream else c.errorStream
       val body=stream?.bufferedReader()?.use{it.readText()}.orEmpty()
       if(code !in 200..299) error(runCatching{JSONObject(body).optString("detail")}.getOrNull().orEmpty().ifBlank{"Could not load classroom messages ($code)"})
       JSONObject(body)
      }finally{c.disconnect()}
     }
     val items=result.optJSONArray("messages")?:org.json.JSONArray()
     if(items.length()>0){
      val newest=items.optJSONObject(items.length()-1)
      val newestId=newest?.optString("id").orEmpty()
      if(!hasLoadedMessages){hasLoadedMessages=true;lastSeenMessageId=newestId}
      else if(newestId.isNotBlank()&&newestId!=lastSeenMessageId){
       lastSeenMessageId=newestId
       if(newest?.optBoolean("is_mine")!=true&&screen!=null){
        screenShareMessage=(newest?.optString("sender_name").orEmpty().ifBlank{"A participant"}) to newest?.optString("text").orEmpty()
       }
      }
     }
     chatMessages.clear()
     for(index in 0 until items.length()){
      val item=items.optJSONObject(index)?:continue
      val sender=if(item.optBoolean("is_mine"))"You" else item.optString("sender_name","Participant")
      val text=item.optString("text")
      if(text.isNotBlank())chatMessages.add("$sender: $text")
     }
     chatEnabled=result.optBoolean("conversation_enabled",true)
    }catch(e:Exception){
     status=e.localizedMessage?: "Could not refresh classroom messages"
    }
    delay(3000)
   }
  }
  LaunchedEffect(screenShareMessage){if(screenShareMessage!=null){delay(6000);screenShareMessage=null}}
  var ending by remember{mutableStateOf(false)}
  val isTeacher=role=="teacher"

  LaunchedEffect(room){
   room.events.collect{e->
    if(e is RoomEvent.ConnectionQualityChanged && e.participant==room.localParticipant){networkQuality=e.quality.name.lowercase()}
    if(e is RoomEvent.DataReceived)runCatching{
    val packet=JSONObject(e.data.toString(Charsets.UTF_8))
    when(packet.optString("type")){
     "speaking_permission","sciencehub-speaking-permission"->{
      // The server sends a targeted speaking_permission packet. The identity
      // check is only needed for older classroom clients' broadcast packet.
      val targeted=packet.optString("type")=="speaking_permission"
      if(targeted||packet.optString("identity")==room.localParticipant.identity?.value){
       invited=packet.optBoolean("allow");speakingAllowed=invited
       status=if(invited)"You can speak. Unmute to talk." else "Speaking is disabled."
       if(!invited){
        runCatching{media.setMicrophoneEnabled(false)}
        stopMicrophoneForegroundService()
        runCatching{media.setScreenShareEnabled(false)}
        mic=false;sharing=false
       }
      }
     }
     "livelearn-hand-raise"->if(isTeacher&&packet.optBoolean("raised")){
      val identity=packet.optString("identity")
      val who=packet.optString("name").ifBlank{identity.ifBlank{"A student"}}
      val key=identity.ifBlank{who}
      if(!raisedHands.contains(key))raisedHands.add(key)
      status="$who raised a hand"
     }else if(isTeacher){
      val identity=packet.optString("identity")
      val who=packet.optString("name")
      raisedHands.remove(identity.ifBlank{who})
     }
     "livelearn-reaction"->{
      val who=packet.optString("name").ifBlank{"A participant"}
      latestReaction="$who reacted ${packet.optString("reaction")}"
      addReaction(who, packet.optString("reaction"))
      status=latestReaction
     }
     "livelearn-private-message"->{
      val who=packet.optString("name").ifBlank{"Participant"}
      val message=packet.optString("text")
      if(message.isNotBlank())chatMessages.add("$who: $message")
     }
    }
   }}
  }
  LaunchedEffect(isTeacher){if(!isTeacher)runCatching{media.setCameraEnabled(false)}}

  val self=tracks.firstOrNull{it.source==Track.Source.CAMERA&&it.participant.identity==room.localParticipant.identity}
  val teacherVideo=tracks.firstOrNull{it.source==Track.Source.CAMERA&&it.participant.identity?.value==teacherIdentity}
  val mainTrack=screen?:teacherVideo?:if(isTeacher)self else null
  val participantTracks=tracks.filter{it.source==Track.Source.CAMERA&&(isTeacher||it.participant.identity!=room.localParticipant.identity)}

  LaunchedEffect(screen){if(screen==null&&immersiveScreen){immersiveScreen=false;setImmersiveLandscape(false)}}

  Column(Modifier.fillMaxSize().background(Color(0xFF070A12))){
   if(!immersiveScreen){
    Row(Modifier.fillMaxWidth().height(58.dp).background(Color(0xFF0C101B)).padding(horizontal=10.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
     Image(painter=painterResource(id=R.drawable.livelearn_logo),contentDescription="LiveLearn",modifier=Modifier.size(32.dp).clip(RoundedCornerShape(8.dp)))
     Text(title,color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleMedium,maxLines=1,modifier=Modifier.weight(1f))
     Row(Modifier.clip(RoundedCornerShape(50)).background(Color(0x33EF4444)).padding(horizontal=8.dp,vertical=5.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)){
      Box(Modifier.size(6.dp).clip(CircleShape).background(Color(0xFFEF4444)))
      Text("LIVE",color=Color(0xFFFCA5A5),style=MaterialTheme.typography.labelSmall,fontWeight=FontWeight.Bold)
     }
     NetworkSignalBars(networkQuality)
     Text("👥 ${people.size}",color=Color(0xFFC7CCDB),style=MaterialTheme.typography.labelSmall)
     if(isTeacher){
      Box(Modifier.clip(RoundedCornerShape(14.dp)).background(Color(0xFF29131D)).clickable(enabled=!ending){if(!ending){ending=true;lifecycleScope.launch(Dispatchers.IO){try{endLesson();withContext(Dispatchers.Main){finish()}}catch(e:Exception){withContext(Dispatchers.Main){ending=false;status=e.message?: "Could not end lesson"}}}}}.padding(horizontal=12.dp,vertical=11.dp)){Text(if(ending)"Ending…" else "■ End lesson",color=Color(0xFFF5A1B1),fontWeight=FontWeight.SemiBold,style=MaterialTheme.typography.labelLarge)}
     }
     TextButton(onClick={finish()},contentPadding=PaddingValues(horizontal=5.dp)){Text("✕",color=Color(0xFFFDA4AF))}
    }
   }
   if(!immersiveScreen){
    Row(Modifier.fillMaxWidth().background(Color(0xFF3B2A12)).padding(horizontal=14.dp,vertical=8.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)){
     Text("REC",color=Color(0xFFFFD27A),fontWeight=FontWeight.ExtraBold,style=MaterialTheme.typography.labelSmall)
     Text("Recording on.",color=Color(0xFFFFE7B3),style=MaterialTheme.typography.labelSmall)
    }
   }

   Box(
    (if(immersiveScreen)Modifier.fillMaxSize() else Modifier.weight(1f).fillMaxWidth().padding(horizontal=12.dp,vertical=8.dp))
     .clip(if(immersiveScreen)RoundedCornerShape(0.dp) else RoundedCornerShape(18.dp))
     .background(Color(0xFF0B0E18)),
    contentAlignment=Alignment.Center
   ){
    if(mainTrack!=null){
     VideoTrackView(trackReference=mainTrack,modifier=Modifier.fillMaxSize(),room=room)
    }else{
     Column(horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(10.dp)){
      Box(Modifier.size(88.dp).clip(CircleShape).background(Color(0xFF38206E)),contentAlignment=Alignment.Center){Text(title.take(2).uppercase(),color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.headlineMedium)}
      Text(if(isTeacher)"Camera preview" else "Waiting for teacher",color=Color.White,fontWeight=FontWeight.SemiBold,style=MaterialTheme.typography.titleMedium)
      Text("Classroom ready.",color=MUTED,style=MaterialTheme.typography.bodySmall)
     }
    }

    if(self!=null&&mainTrack!=self&&!immersiveScreen){
     Box(Modifier.align(Alignment.BottomEnd).padding(12.dp).size(112.dp,142.dp).clip(RoundedCornerShape(14.dp)).background(CARD)){
      VideoTrackView(trackReference=self,modifier=Modifier.fillMaxSize(),room=room)
      Text("You",Modifier.align(Alignment.BottomStart).padding(7.dp).background(Color(0xCC080A12),RoundedCornerShape(6.dp)).padding(horizontal=7.dp,vertical=4.dp),color=Color.White,style=MaterialTheme.typography.labelSmall)
     }
    }
    if(screenShareMessage!=null){
     Column(Modifier.align(Alignment.TopCenter).padding(top=54.dp,start=12.dp,end=12.dp).fillMaxWidth().clip(RoundedCornerShape(14.dp)).background(Color(0xF20F172A)).padding(horizontal=15.dp,vertical=11.dp),verticalArrangement=Arrangement.spacedBy(3.dp)){
      Text("NEW CLASS MESSAGE",color=LIME,fontWeight=FontWeight.ExtraBold,style=MaterialTheme.typography.labelSmall)
      Text(screenShareMessage!!.first,color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.labelMedium,maxLines=1)
      Text(screenShareMessage!!.second,color=Color.White,style=MaterialTheme.typography.bodyMedium,maxLines=3)
     }
    }
    Image(painter=painterResource(id=R.drawable.livelearn_logo),contentDescription="LiveLearn logo",modifier=Modifier.align(Alignment.BottomEnd).padding(14.dp).size(42.dp).alpha(0.78f))
    if(screen!=null||sharing){
     Text("SCREEN SHARING",Modifier.align(Alignment.TopStart).padding(12.dp).background(CARD,RoundedCornerShape(7.dp)).padding(8.dp),color=Color.White,style=MaterialTheme.typography.labelSmall)
     // Only viewers can expand the incoming screen track. The host must not
     // display their own captured screen back inside the captured screen.
     if(screen!=null)TextButton(onClick={val next=!immersiveScreen;immersiveScreen=next;setImmersiveLandscape(next)},modifier=Modifier.align(Alignment.TopEnd).padding(8.dp).background(CARD,RoundedCornerShape(20.dp))){Text(if(immersiveScreen)"Exit full screen" else "Full screen",color=Color.White)}
    }
    if(reactionFeed.isNotEmpty()) Column(Modifier.align(Alignment.BottomStart).padding(start=12.dp,bottom=52.dp).widthIn(max=240.dp),verticalArrangement=Arrangement.spacedBy(6.dp)){ reactionFeed.forEachIndexed{index,item-> Row(Modifier.fillMaxWidth().background(Color(0xDD070A12),RoundedCornerShape(24.dp)).padding(horizontal=11.dp,vertical=7.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(9.dp)){Text(item.second,fontSize=25.sp);Text(item.first,color=Color.White,fontWeight=FontWeight.SemiBold,style=MaterialTheme.typography.labelMedium,maxLines=1)} } }
    Text(status,Modifier.align(Alignment.BottomStart).padding(12.dp).background(CARD.copy(alpha=.94f),RoundedCornerShape(8.dp)).padding(horizontal=10.dp,vertical=7.dp),color=Color.White,style=MaterialTheme.typography.labelSmall)
   }

   if(!immersiveScreen){
    LazyRow(
     Modifier.fillMaxWidth().height(78.dp).padding(start=8.dp,end=8.dp,top=2.dp,bottom=4.dp),
     horizontalArrangement=Arrangement.spacedBy(9.dp)
    ){
     items(people){person->
      val identity=person.identity?.value.orEmpty()
      val displayName=person.name?:identity.ifBlank{"Participant"}
      val personTrack=participantTracks.firstOrNull{it.participant.identity==person.identity}
      val handRaised=raisedHands.contains(identity)||raisedHands.contains(displayName)
      Column(Modifier.width(108.dp).fillMaxHeight().clip(RoundedCornerShape(10.dp)).background(Color(0xFF111827))){
       Box(Modifier.weight(1f).fillMaxWidth().background(Color(0xFF171B29)),contentAlignment=Alignment.Center){
        if(personTrack!=null)VideoTrackView(trackReference=personTrack,modifier=Modifier.fillMaxSize(),room=room)
        else Text(displayName.take(2).uppercase(),color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleLarge)
        if(person.identity==room.localParticipant.identity)Text("YOU",Modifier.align(Alignment.TopEnd).padding(5.dp).background(Color(0xFF7138D5),RoundedCornerShape(5.dp)).padding(horizontal=5.dp,vertical=3.dp),color=Color.White,style=MaterialTheme.typography.labelSmall)
        if(isTeacher&&handRaised)Text("✋",Modifier.align(Alignment.TopStart).padding(5.dp).background(Color(0xFF7138D5),CircleShape).padding(horizontal=7.dp,vertical=4.dp),color=Color.White,style=MaterialTheme.typography.titleMedium)
       }
       Row(Modifier.fillMaxWidth().padding(horizontal=7.dp,vertical=5.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(4.dp)){
        Column(Modifier.weight(1f)){
         Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(4.dp)){
          Text(displayName,color=Color.White,style=MaterialTheme.typography.labelSmall,maxLines=1)
          if(subscribedIdentities.contains(identity))Text("✓",Modifier.size(15.dp).clip(CircleShape).background(Color(0xFF168FE5)),color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.labelSmall,textAlign=androidx.compose.ui.text.style.TextAlign.Center)
         }
         val quality=person.connectionQuality.name.lowercase()
         val qualityColor=when(quality){"excellent","good"->Color(0xFF86EFAC);"poor","lost"->Color(0xFFFCA5A5);else->Color(0xFFCBD5E1)}
         Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)){NetworkSignalBars(quality);Text(quality.replaceFirstChar{it.uppercase()},color=qualityColor,style=MaterialTheme.typography.labelSmall,maxLines=1)}
        }
        if(isTeacher&&handRaised)Text("✋",color=Color(0xFFC8F169),style=MaterialTheme.typography.labelSmall)
       }
      }
     }
     if(people.isEmpty()){
      item{Box(Modifier.fillMaxWidth().height(82.dp),contentAlignment=Alignment.Center){Text("No participants yet",color=MUTED,style=MaterialTheme.typography.labelSmall)}}
     }
    }

    if(!isTeacher&&invited)Row(Modifier.fillMaxWidth().padding(horizontal=12.dp,vertical=4.dp).background(Color(0xFF14382B),RoundedCornerShape(10.dp)).padding(10.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(8.dp)){
     Icon(Icons.Filled.Mic,contentDescription=null,tint=Color(0xFFC8F169),modifier=Modifier.size(18.dp))
     Text("You can speak. Tap mic to unmute.",Modifier.weight(1f),color=Color.White,style=MaterialTheme.typography.bodySmall)
    }

    Row(
     Modifier.fillMaxWidth().padding(horizontal=7.dp,vertical=8.dp),
     horizontalArrangement=Arrangement.spacedBy(6.dp),
     verticalAlignment=Alignment.CenterVertically
    ){
     if(isTeacher){
      ClassroomControl("Disable chat","▢̸",chatEnabled,Modifier.weight(1f)){
       val next=!chatEnabled
       lifecycleScope.launch(Dispatchers.IO){
        try{
         val c=apiUrl("classrooms/lessons/$lessonId/messages").openConnection() as HttpURLConnection
         c.requestMethod="POST";c.connectTimeout=15000;c.readTimeout=20000
         c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json")
         c.doOutput=true;c.outputStream.use{it.write(JSONObject().put("action","set_conversations").put("enabled",next).toString().toByteArray())}
         val code=c.responseCode;val body=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
         if(code !in 200..299)error(runCatching{JSONObject(body).optString("detail")}.getOrNull().orEmpty().ifBlank{"Could not update chat setting"})
         withContext(Dispatchers.Main){chatEnabled=next;status=if(next)"Classroom chat enabled" else "Classroom chat disabled"}
        }catch(e:Exception){withContext(Dispatchers.Main){status=e.message?: "Could not update chat"}}
       }
      }
      ClassroomControl("Mic","♩̸",mic,Modifier.weight(1f)){askMedia(Manifest.permission.RECORD_AUDIO){lifecycleScope.launch{try{if(!mic){startMicrophoneForegroundService();delay(300);media.setMicrophoneEnabled(true);mic=true;status="Mic active in background"}else{media.setMicrophoneEnabled(false);mic=false;stopMicrophoneForegroundService();status="Microphone muted"}}catch(e:Exception){if(!mic)stopMicrophoneForegroundService();status=e.message?: "Microphone error"}}}}
      ClassroomControl("Camera","▣̸",cam,Modifier.weight(1f)){
       if(!cam&&sharing)pendingMediaSwitch="camera" else askMedia(Manifest.permission.CAMERA){lifecycleScope.launch{media.setCameraEnabled(!cam);cam=!cam}}
      }
      ClassroomControl("Flip camera","↻",false,Modifier.weight(1f)){
       lifecycleScope.launch {
        try {
         val videoTrack=room.localParticipant.getTrackPublication(Track.Source.CAMERA)?.track as? LocalVideoTrack
         if(videoTrack==null){
          status="Turn on your camera before switching"
         }else{
          val nextPosition=when(videoTrack.options.position){
           CameraPosition.FRONT->CameraPosition.BACK
           CameraPosition.BACK->CameraPosition.FRONT
           else->CameraPosition.BACK
          }
          videoTrack.switchCamera(position=nextPosition)
          status=if(nextPosition==CameraPosition.BACK)"Back camera selected" else "Front camera selected"
         }
        }catch(e:Exception){status=e.message?: "Could not switch camera"}
       }
      }
      ClassroomControl("Share","▰",sharing,Modifier.weight(1f)){
       if(sharing)lifecycleScope.launch{media.setScreenShareEnabled(false);sharing=false}
       else if(cam)pendingMediaSwitch="screen" else askScreen{d->lifecycleScope.launch{try{media.setScreenShareEnabled(true,ScreenCaptureParams(d));sharing=true;status="Screen sharing"}catch(e:Exception){status=e.message?: "Screen sharing failed"}}}
      }
      ClassroomControl("React","☺",showReactionPicker,Modifier.weight(1f)){showReactionPicker=!showReactionPicker}
      ClassroomControl("Hands","✋",false,Modifier.weight(1f)){showPeople=true;status="View participants to manage raised hands"}
      ClassroomControl("People","♟",false,Modifier.weight(1f)){showPeople=true}
     }else{
      ClassroomControl("Chat","▢",false,Modifier.weight(1f)){showChat=true}
      ClassroomControl("Mic","♩̸",mic,Modifier.weight(1f)){
       if(!invited)status="Wait for teacher access" else askMedia(Manifest.permission.RECORD_AUDIO){lifecycleScope.launch{try{if(!mic){startMicrophoneForegroundService();delay(300);media.setMicrophoneEnabled(true);mic=true;status="Mic active in background"}else{media.setMicrophoneEnabled(false);mic=false;stopMicrophoneForegroundService();status="Microphone muted"}}catch(e:Exception){if(!mic)stopMicrophoneForegroundService();status=e.message?: "Microphone error"}}}
      }
      ClassroomControl("Camera","▣̸",false,Modifier.weight(1f)){status="Student cameras off"}
      ClassroomControl("Share","▰",sharing,Modifier.weight(1f)){
       if(!invited)status="Wait for teacher access to share." else if(sharing)lifecycleScope.launch{media.setScreenShareEnabled(false);sharing=false} else if(cam)pendingMediaSwitch="screen" else askScreen{d->lifecycleScope.launch{try{media.setScreenShareEnabled(true,ScreenCaptureParams(d));sharing=true;status="Screen sharing"}catch(e:Exception){status=e.message?: "Screen sharing failed"}}}
      }
      ClassroomControl("React","☺",showReactionPicker,Modifier.weight(1f)){showReactionPicker=!showReactionPicker}
      ClassroomControl(if(hand)"Hands" else "Hands","✋",hand,Modifier.weight(1f)){
       hand=!hand
       lifecycleScope.launch{runCatching{room.localParticipant.publishData(JSONObject().put("type","livelearn-hand-raise").put("identity",room.localParticipant.identity?.value).put("name",room.localParticipant.name).put("raised",hand).toString().toByteArray());status=if(hand)"Hand raised" else "Hand lowered"}.onFailure{status="Could not raise hand"}}
      }
      ClassroomControl("People","♟",false,Modifier.weight(1f)){showPeople=true}
     }
    }
   }
  }

  if(pendingMediaSwitch!=null) AlertDialog(
   onDismissRequest={pendingMediaSwitch=null},
   title={Text(if(pendingMediaSwitch=="camera")"Stop screen sharing first?" else "Turn off your camera first?")},
   text={Text(if(pendingMediaSwitch=="camera")"LiveLearn can't use your camera while you're sharing your screen. Stop sharing and turn on your camera?" else "LiveLearn switches between camera video and screen sharing. Turn off your camera and start sharing your screen?")},
   confirmButton={TextButton(onClick={
    val action=pendingMediaSwitch;pendingMediaSwitch=null
    lifecycleScope.launch{try{
     if(action=="camera"){
      media.setScreenShareEnabled(false);sharing=false
      askMedia(Manifest.permission.CAMERA){lifecycleScope.launch{try{media.setCameraEnabled(true);cam=true;status="Camera on"}catch(e:Exception){status=e.message?:"Could not turn on camera"}}}
     }else{
      media.setCameraEnabled(false);cam=false
      askScreen{d->lifecycleScope.launch{try{media.setScreenShareEnabled(true,ScreenCaptureParams(d));sharing=true;status="Screen sharing"}catch(e:Exception){status=e.message?:"Screen sharing failed"}}}
     }
    }catch(e:Exception){status=e.message?:"Could not switch media"}}
   }){Text("Continue")}},
   dismissButton={TextButton(onClick={pendingMediaSwitch=null}){Text("Cancel")}}
  )

  if(showPeople)Dialog(onDismissRequest={showPeople=false},properties=DialogProperties(usePlatformDefaultWidth=false)){
   Column(Modifier.fillMaxSize().background(Color(0xFF0C101B)).padding(16.dp)){
    Row(Modifier.fillMaxWidth().padding(bottom=14.dp),verticalAlignment=Alignment.CenterVertically){
     Column(Modifier.weight(1f)){Text("Participants · ${people.size}",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleLarge);Text("Class participants",color=MUTED,style=MaterialTheme.typography.bodySmall)}
     TextButton(onClick={showPeople=false}){Text("✕",color=Color.White)}
    }
    Row(Modifier.fillMaxWidth().padding(bottom=12.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){
     Button(onClick={showPeople=true},modifier=Modifier.weight(1f),colors=ButtonDefaults.buttonColors(containerColor=ACCENT)){Text("People")}
     OutlinedButton(onClick={showPeople=false;showChat=true},modifier=Modifier.weight(1f)){Text("Chat",color=Color.White)}
    }
    val speakableIdentities=people.mapNotNull{it.identity?.value?.takeIf{identity->identity.isNotBlank()&&identity!=room.localParticipant.identity?.value}}
    val everyoneCanSpeak=speakableIdentities.isNotEmpty()&&speakableIdentities.all{speakingParticipants.contains(it)}
    if(isTeacher)Button(onClick={lifecycleScope.launch {
     val allowAll=!everyoneCanSpeak
     var succeeded=0
     var failed=0
     speakableIdentities.forEach{identity->
      try{withContext(Dispatchers.IO){grant(identity,allowAll)};if(allowAll){if(!speakingParticipants.contains(identity))speakingParticipants.add(identity)}else{speakingParticipants.remove(identity)};succeeded++}catch(e:Exception){failed++}
     }
     status=if(failed==0){if(allowAll)"Speaking enabled for $succeeded participant(s)" else "Speaking disabled for $succeeded participant(s)"}else{"Updated $succeeded participant(s); $failed failed"}
    }},modifier=Modifier.fillMaxWidth(),colors=ButtonDefaults.buttonColors(containerColor=if(everyoneCanSpeak)Color(0xFF9B3434) else ACCENT),enabled=speakableIdentities.isNotEmpty()){Text(if(everyoneCanSpeak)"Disallow everyone to speak" else "Allow everyone to speak")}
    Column(Modifier.weight(1f).verticalScroll(rememberScrollState()),verticalArrangement=Arrangement.spacedBy(9.dp)){
     people.forEach{person->
      val identity=person.identity?.value.orEmpty()
      val name=person.name?:identity.ifBlank{"Participant"}
      val raised=raisedHands.contains(identity)||raisedHands.contains(name)
      Row(Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Color(0xFF151C2B)).padding(12.dp),verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(10.dp)){
       Box(Modifier.size(40.dp).clip(CircleShape).background(Color(0xFF38206E)),contentAlignment=Alignment.Center){Text(name.take(1).uppercase(),color=Color.White,fontWeight=FontWeight.Bold)}
       Column(Modifier.weight(1f)){
        Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)){
         Text(name,color=Color.White,fontWeight=FontWeight.SemiBold)
         if(subscribedIdentities.contains(identity))Text("✓",Modifier.size(17.dp).clip(CircleShape).background(Color(0xFF168FE5)),color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.labelSmall,textAlign=androidx.compose.ui.text.style.TextAlign.Center)
        }
        Text(if(identity==room.localParticipant.identity?.value)"You" else "Participant",color=MUTED,style=MaterialTheme.typography.labelSmall)
        val quality=person.connectionQuality.name.lowercase()
        val qualityColor=when(quality){"excellent","good"->Color(0xFF86EFAC);"poor","lost"->Color(0xFFFCA5A5);else->Color(0xFFCBD5E1)}
        Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)){
         Box(Modifier.size(6.dp).clip(CircleShape).background(qualityColor))
         Row(verticalAlignment=Alignment.CenterVertically,horizontalArrangement=Arrangement.spacedBy(5.dp)){NetworkSignalBars(quality);Text("Network: ${quality.replaceFirstChar{it.uppercase()}}",color=qualityColor,style=MaterialTheme.typography.labelSmall)}
        }
       }
       if(raised)Text("✋ Hand",color=Color(0xFFC8F169),style=MaterialTheme.typography.labelSmall)
       if(isTeacher&&identity.isNotBlank()&&identity!=room.localParticipant.identity?.value){
        val canSpeak=speakingParticipants.contains(identity)
        TextButton(onClick={lifecycleScope.launch(Dispatchers.IO){try{grant(identity,!canSpeak);withContext(Dispatchers.Main){if(canSpeak){speakingParticipants.remove(identity);status="Speaking permission revoked for $name"}else{if(!speakingParticipants.contains(identity))speakingParticipants.add(identity);status="$name can now speak"}}}catch(e:Exception){withContext(Dispatchers.Main){status=e.message?:if(canSpeak)"Could not revoke speaking permission" else "Could not invite participant"}}}}){Text(if(canSpeak)"Revoke" else "Invite",color=if(canSpeak)Color(0xFFFCA5A5) else Color(0xFFC8F169))}
       }
      }
     }
     if(people.isEmpty())Text("No participants yet.",color=MUTED)
    }
   }
  }
  if(showReactionPicker){
   AlertDialog(
    onDismissRequest={showReactionPicker=false},
    title={Text("Send a reaction")},
    text={
     Row(horizontalArrangement=Arrangement.spacedBy(8.dp)){
      listOf("👍","👎","👏","❤️","🎉").forEach{emoji->
       TextButton(onClick={
        lifecycleScope.launch{
         runCatching{
          room.localParticipant.publishData(
           JSONObject().put("type","livelearn-reaction").put("reaction",emoji).put("name",room.localParticipant.name).toString().toByteArray()
          )
          addReaction("You", emoji)
          status="Reaction sent"
         }.onFailure{status=it.message?: "Could not send reaction"}
         showReactionPicker=false
        }
       }){
        Text(emoji,style=MaterialTheme.typography.headlineMedium)
       }
      }
     }
    },
    confirmButton={TextButton(onClick={showReactionPicker=false}){Text("Close")}}
   )
  }
  if(showChat)Dialog(onDismissRequest={showChat=false},properties=DialogProperties(usePlatformDefaultWidth=false)){
   val chatDialogWindow=(LocalView.current.parent as? DialogWindowProvider)?.window
   SideEffect { chatDialogWindow?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE) }
   Column(Modifier.fillMaxSize().imePadding().background(Color(0xFF0C101B)).padding(horizontal=16.dp,vertical=12.dp)){
    Row(Modifier.fillMaxWidth().padding(bottom=12.dp),verticalAlignment=Alignment.CenterVertically){
     Column(Modifier.weight(1f)){Text("Classroom chat",color=Color.White,fontWeight=FontWeight.Bold,style=MaterialTheme.typography.titleLarge);Text(if(chatKind=="announcement")"Announcement to everyone" else "Messages for this lesson",color=MUTED,style=MaterialTheme.typography.bodySmall)}
     IconButton(onClick={showChat=false}){Icon(Icons.Filled.Close,contentDescription="Close chat",tint=Color.White)}
    }
    Row(Modifier.fillMaxWidth().padding(bottom=10.dp),horizontalArrangement=Arrangement.spacedBy(8.dp)){
     OutlinedButton(onClick={showChat=false;showPeople=true},modifier=Modifier.weight(1f)){Icon(Icons.Filled.People,contentDescription=null,modifier=Modifier.size(17.dp));Spacer(Modifier.width(6.dp));Text("People",color=Color.White)}
     Button(onClick={showChat=true},modifier=Modifier.weight(1f),colors=ButtonDefaults.buttonColors(containerColor=ACCENT)){Icon(Icons.Filled.Chat,contentDescription=null,modifier=Modifier.size(17.dp));Spacer(Modifier.width(6.dp));Text("Chat")}
    }
    Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()).padding(vertical=8.dp),verticalArrangement=Arrangement.spacedBy(9.dp)){
     if(chatMessages.isEmpty())Column(Modifier.fillMaxWidth().padding(top=32.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.spacedBy(8.dp)){
      Box(Modifier.size(54.dp).clip(CircleShape).background(Color(0xFF211B35)),contentAlignment=Alignment.Center){Icon(Icons.Filled.Chat,contentDescription=null,tint=Color(0xFFD8C5FF),modifier=Modifier.size(25.dp))}
      Text("No messages yet",color=Color.White,fontWeight=FontWeight.SemiBold)
      Text("Message the class.",color=MUTED,style=MaterialTheme.typography.bodySmall)
     }
     chatMessages.takeLast(80).forEach{message->
      val mine=message.startsWith("You:")
      Row(Modifier.fillMaxWidth(),horizontalArrangement=if(mine)Arrangement.End else Arrangement.Start){
       Text(message,Modifier.widthIn(max=320.dp).clip(RoundedCornerShape(topStart=16.dp,topEnd=16.dp,bottomStart=if(mine)16.dp else 5.dp,bottomEnd=if(mine)5.dp else 16.dp)).background(if(mine)Color(0xFF38206E) else Color(0xFF171D2B)).padding(horizontal=14.dp,vertical=11.dp),color=Color.White,style=MaterialTheme.typography.bodyMedium)
      }
     }
    }
    if(chatKind=="announcement")Text("Announcement",Modifier.padding(start=8.dp,bottom=6.dp),color=Color(0xFFC8F169),style=MaterialTheme.typography.labelSmall)
    Surface(modifier=Modifier.fillMaxWidth(),shape=RoundedCornerShape(27.dp),color=Color(0xFF171D2B),tonalElevation=2.dp){
     Row(Modifier.padding(start=7.dp,end=8.dp,top=7.dp,bottom=7.dp),verticalAlignment=Alignment.Bottom,horizontalArrangement=Arrangement.spacedBy(7.dp)){
      Box{
       IconButton(onClick={showChatActions=true},modifier=Modifier.size(40.dp).background(Color(0xFF252C3C),CircleShape)){Icon(Icons.Filled.Add,contentDescription="Chat options",tint=Color(0xFFE5E7EF))}
       DropdownMenu(expanded=showChatActions,onDismissRequest={showChatActions=false}){
        DropdownMenuItem(text={Text("Message everyone")},onClick={chatKind="public";showChatActions=false})
        if(isTeacher)DropdownMenuItem(text={Text("Send announcement")},onClick={chatKind="announcement";showChatActions=false})
       }
      }
      BasicTextField(value=draft,onValueChange={draft=it},modifier=Modifier.weight(1f).heightIn(min=42.dp,max=128.dp).padding(vertical=10.dp),enabled=chatEnabled||isTeacher,textStyle=MaterialTheme.typography.bodyLarge.copy(color=Color.White),cursorBrush=androidx.compose.ui.graphics.SolidColor(Color(0xFFC8F169)),keyboardOptions=KeyboardOptions(imeAction=ImeAction.Send),keyboardActions=KeyboardActions(onSend={if(draft.isNotBlank())keyboard?.hide()}),decorationBox={inner->Box{if(draft.isBlank())Text(if(chatKind=="announcement")"Write an announcement…" else "Message the class…",color=Color(0xFF8992A5),style=MaterialTheme.typography.bodyLarge);inner()}})
      IconButton(onClick={
       val message=draft.trim()
       if(message.isNotEmpty())lifecycleScope.launch(Dispatchers.IO){
        try{
         val c=apiUrl("classrooms/lessons/$lessonId/messages").openConnection() as HttpURLConnection
         c.requestMethod="POST";c.connectTimeout=15000;c.readTimeout=20000
         c.setRequestProperty("Accept","application/json");c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json");c.doOutput=true
         try{
          c.outputStream.use{it.write(JSONObject().put("text",message).put("kind",chatKind).toString().toByteArray(Charsets.UTF_8))}
          val code=c.responseCode
          val body=(if(code in 200..299)c.inputStream else c.errorStream)?.bufferedReader()?.use{it.readText()}.orEmpty()
          if(code !in 200..299)error(runCatching{JSONObject(body).optString("detail")}.getOrNull().orEmpty().ifBlank{"Message could not be sent ($code)"})
          withContext(Dispatchers.Main){draft="";chatKind="public";keyboard?.hide();status="Message sent"}
         }finally{c.disconnect()}
        }catch(e:Exception){withContext(Dispatchers.Main){status=e.localizedMessage?: "Message could not be sent"}}
       }
      },enabled=draft.isNotBlank()&&(chatEnabled||isTeacher),modifier=Modifier.size(42.dp).background(if(draft.isNotBlank())ACCENT else Color(0xFF303849),CircleShape)){
       Icon(Icons.Filled.Send,contentDescription="Send message",tint=Color.White,modifier=Modifier.size(19.dp))
      }
     }
    }
    if(!chatEnabled&&!isTeacher)Text("Chat is disabled.",Modifier.padding(top=7.dp,start=8.dp),color=Color(0xFFFCA5A5),style=MaterialTheme.typography.labelSmall)
   }
  }
  }
 @Composable private fun ClassroomControl(label:String,icon:String,active:Boolean,modifier:Modifier=Modifier,click:()->Unit){
  val vector=when(label){
   "Mic"->if(active)Icons.Filled.Mic else Icons.Filled.MicOff
   "Camera"->if(active)Icons.Filled.Videocam else Icons.Filled.VideocamOff
   "Flip camera"->Icons.Filled.Add
   "Share"->Icons.Filled.ScreenShare
   "Hands"->Icons.Filled.FrontHand
   "People"->Icons.Filled.People
   "Chat","Disable chat"->Icons.Filled.Forum
   "React"->Icons.Filled.Add
   else->Icons.Filled.Add
  }
  val mediaControl=label=="Mic"||label=="Camera"
  val surfaceColor=when {
   label=="Disable chat"&&active->Color(0xFF12633D)
   label=="Disable chat"&&!active->Color(0xFF8F2632)
   mediaControl&&active->Color(0xFF12633D)
   mediaControl&&!active->Color(0xFF8F2632)
   active->Color(0xFF38256A)
   else->Color(0xFF182235)
  }
  val iconColor=if(mediaControl)Color.White else if(active)Color(0xFFE9DDFF) else Color(0xFFE5E7EF)
  Column(modifier.height(58.dp).shadow(7.dp,RoundedCornerShape(14.dp)).clip(RoundedCornerShape(14.dp)).background(surfaceColor).clickable(onClick=click).padding(horizontal=2.dp,vertical=5.dp),horizontalAlignment=Alignment.CenterHorizontally,verticalArrangement=Arrangement.Center){
   if(label=="Flip camera") Text("↻",color=iconColor,fontSize=27.sp,lineHeight=27.sp) else Icon(vector,contentDescription=label,tint=iconColor,modifier=Modifier.size(24.dp))
  }
 }

 private fun endLesson(){
  val c=apiUrl("classrooms/lessons/$lessonId/end").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=15000;c.readTimeout=20000
  c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json")
  c.doOutput=true;c.outputStream.use{it.write("{}".toByteArray())}
  val code=c.responseCode
  val body=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()}
  c.disconnect()
  if(code !in 200..299)error(runCatching{JSONObject(body).optString("detail")}.getOrNull().orEmpty().ifBlank{"Could not end lesson ($code)"})
 }
 private fun fetchSubscribedIdentities(identities:List<String>):Set<String>{
  if(identities.isEmpty())return emptySet()
  val query=identities.distinct().joinToString("&"){"identity=$it"}
  val c=apiUrl("classrooms/lessons/$lessonId/participant-subscriptions?$query").openConnection() as HttpURLConnection
  c.requestMethod="GET";c.connectTimeout=10000;c.readTimeout=15000;c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Accept","application/json")
  val code=c.responseCode;val body=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)return emptySet()
  val values=JSONObject(body).optJSONArray("subscribed_users")?:return emptySet()
  return buildSet{for(i in 0 until values.length())add(values.optString(i))}
 }
 private fun grant(identity:String,allow:Boolean=true){
  val c=apiUrl("classrooms/lessons/$lessonId/participants/speaking-permission/").openConnection() as HttpURLConnection
  c.requestMethod="POST";c.connectTimeout=10000;c.readTimeout=15000;c.setRequestProperty("Authorization","Bearer $access");c.setRequestProperty("Content-Type","application/json");c.doOutput=true
  c.outputStream.use{it.write(JSONObject().put("participant_identity",identity).put("allow",allow).toString().toByteArray())}
  val code=c.responseCode;val b=(if(code in 200..299)c.inputStream else c.errorStream).bufferedReader().use{it.readText()};c.disconnect()
  if(code !in 200..299)error(JSONObject(b).optString("detail").ifBlank{if(allow)"Could not invite participant" else "Could not revoke speaking permission"})
 }
}


@Composable
private fun SubscriptionRequiredPrompt(onViewPlans:()->Unit,onBack:()->Unit){
 AlertDialog(
  onDismissRequest=onBack,
  title={Text("Class locked",fontWeight=FontWeight.Bold)},
  text={
   Column(verticalArrangement=Arrangement.spacedBy(10.dp)){
    Text("Subscribe to join this class.")
    Text("ONE MONTH  •  UGX 50,000",fontWeight=FontWeight.Bold,color=Color.White)
    Text("TWO MONTHS  •  UGX 100,000",fontWeight=FontWeight.Bold,color=Color.White)
    HorizontalDivider(color=Color.White.copy(alpha=.15f))
    Text("Pay to 0788996041",fontWeight=FontWeight.Bold,color=Color.White)
    Text("Account name: NTWARANE GIDEON")
    Text("Use your name as reference. Send proof to your teacher.")
    Text("Free classes stay open.")
   }
  },
  confirmButton={Button(onClick=onViewPlans){Text("Payment details")}},
  dismissButton={TextButton(onClick=onBack){Text("Not now")}},
  containerColor=CARD,
  titleContentColor=Color.White,
  textContentColor=Color(0xFFD1D5DB)
 )
}
