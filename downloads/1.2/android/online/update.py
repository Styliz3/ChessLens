"""Apply the 1.2.2 community changes to the existing public 1.2 Android project."""
from pathlib import Path
import re, shutil, sys
files=Path(__file__).resolve().parent
src=Path('app/src/main/java/com/chesslens')
if not src.is_dir(): raise SystemExit('Run from the root of the public app project')
def edit(path,*pairs):
    p=Path(path)
    text=p.read_text()
    for a,b in pairs:
        if not a in text: raise SystemExit(f'Unrecognized input in {p}')
        text=text.replace(a,b)
    p.write_text(text)
if '--preview' in sys.argv:
    # Independently installable preview. Keep the publisher check and online activation.
    pin=(files/'preview.sha256').read_text().strip()
    assert re.fullmatch('[0-9a-f]{64}',pin)
    p=src/'Edition.java'
    s,n=re.subn(r'RELEASE_SHA256="[0-9a-f]{64}"',f'RELEASE_SHA256="{pin}"',p.read_text())
    assert n==1
    p.write_text(s.replace('com.chesslens.v12.', 'com.chesslens.preview122.'))
    edit('app/build.gradle.kts',('com.chesslens.v12.', 'com.chesslens.preview122.'),('="ChessLens Free"','="ChessLens Free Preview"'),('="ChessLens Pro"','="ChessLens Pro Preview"'))
    sys.exit(0)
shutil.copyfile(files/'Online.kt',src/'LiveSessions.kt')
shutil.copyfile(files/'Practice.kt',src/'Practice.kt')
edit('app/build.gradle.kts',('versionCode = 120','versionCode = 122'),('versionCode=121','versionCode=122'),('versionName = "1.2"','versionName = "1.2.2"'))
edit(src/'Edition.java',('Pro   ·   1.2"', 'Pro   ·   1.2.2"'))
free=Path('app/src/free')
free.mkdir(exist_ok=True)
(free/'AndroidManifest.xml').write_text(Path('app/src/pro/AndroidManifest.xml').read_text().replace('Pro bot practice','Free bot practice'))
edit(src/'MainActivity.kt',('LiveSessions.foreground(', 'LiveSessions.foreground(this,'),('Pro 1.2"', 'Pro 1.2.2"'),('Free 1.2"', 'Free 1.2.2"'),('ChessLens 1.2 ·','ChessLens 1.2.2 ·'),
('  group("Setup and help"){','''  group("Online in ChessLens"){
   toggle("Show online count",LiveSessions.enabled(this@MainActivity)){v->LiveSessions.allow(this@MainActivity,v)}
   addView(label("Counts active sessions across Android, PC and iOS. The app and overlay count together. A session disappears after 90 seconds of inactivity.",13f))
   addView(label("A random ID is sent every 30 seconds while active. Turning the count off stops check-ins. Boards and moves stay on your device.",13f))
  }
  group("Bot practice"){
   addView(label("Open a supported bot board, open Lens and tap Auto Play. Choose a delay. Use a limit of 1 for a single move.",13f))
   slider("Move limit · 0 unlimited",BotSession.limit(this@MainActivity),0,50,1){n->BotSession.setLimit(this@MainActivity,n)}'''),
('   addView(label("While ChessLens is open or tracking, a temporary random session ID is sent every 30 seconds for the live count. Boards and moves stay on your device.",13f))',''),
('if(BuildConfig.IS_PRO)addView(label("Bot practice','addView(label("Bot practice'),
('if(BuildConfig.IS_PRO)addView(button("Accessibility','addView(button("Accessibility'),
('if(BuildConfig.IS_PRO)toggle("Promote','toggle("Promote'),
('   addView(button("Export source','''  }
  group("Setup and help"){
   addView(button("Export source'''))
edit(src/'OverlayService.kt',
('    private val controlsParams=', '''    private val totalLine = TextView(context).apply {
        textSize=12f
        setTextColor(0xffc7c7ce.toInt())
        setPadding(6,0,6,8)
    }
    fun displayOnline(label: String) { totalLine.text=label }
    private val controlsParams='''),
('ChessLens Pro  1.2"', 'ChessLens Pro  1.2.2"'),('ChessLens Free  1.2"', 'ChessLens Free  1.2.2"'),
('if(!BuildConfig.IS_PRO)playControl.visibility=View.GONE','controls.panel.addView(totalLine)'),
('        controls.panel.addView(advanced)','''        if(BuildConfig.IS_PRO && nightControl.parent==null)advanced.addView(nightControl,LinearLayout.LayoutParams(-1,-2))
        controls.panel.addView(advanced)'''))
edit(src/'ScreenCaptureService.kt',('LiveSessions.capture(false)','LiveSessions.capture(this,false)'),
('LiveSessions.capture(true)','''LiveSessions.capture(this,true)
            scope.launch { LiveSessions.caption.collect { overlay?.displayOnline(it) } }'''),
('if(!BuildConfig.IS_PRO || !Edition.valid())return;autoplay','if((c=="night" && !BuildConfig.IS_PRO) || !Edition.engineAllowed())return;BotSession.begin(this);autoplay'),
('fun active()=Edition.valid() && playId','fun active()=Edition.engineAllowed() && BotSession.confirmed(target) && playId'),
('val accepted=MoveAccess.live?.move(','''if(!BotSession.confirmed(target)) { stopAuto("Auto Play requires a visible bot game");continue }
                        val accepted=MoveAccess.live?.move('''))
# End practice after the optional promotion menu has closed, before another move can start.
p=src/'ScreenCaptureService.kt'
code=p.read_text()
mark=code.index('val accepted=MoveAccess.live?.move(')
end=code.index('} finally {',mark)
code=code[:end]+'''    if(accepted && playId==id && BotSession.finished())stopAuto("Practice move limit reached")
                    '''+code[end:]
p.write_text(code)
edit('README.md',('ChessLens 1.2 for Android','ChessLens 1.2.2 for Android'),('No activation or Accessibility service.', 'Optional Accessibility for bot practice. No activation.'),('It requires the presence worker.', 'The app and menu display the 90-second total across Android, PC and iOS. Turn off the counter to stop sending updates.'))
