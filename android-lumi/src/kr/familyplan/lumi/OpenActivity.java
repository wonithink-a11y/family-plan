package kr.familyplan.lumi;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** "루미" 아이콘: 패밀리플랜을 루미가 바로 듣는 주소로 연다. 화면도 저장하는 것도 없다. */
public class OpenActivity extends Activity {
  static final String SCOPE = "https://wonithink-a11y.github.io/family-plan/", URL = SCOPE + "?lumi=1";
  static final String META = "org.chromium.webapk.shell_apk.";

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    KeyguardManager k = getSystemService(KeyguardManager.class);
    if (k == null || !k.isKeyguardLocked()) { open(); return; }
    // 밀어서 잠금 해제면 저절로 풀리고, PIN·패턴이면 입력 화면이 뜬다
    k.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
      @Override public void onDismissSucceeded() { open(); }
      @Override public void onDismissCancelled() { finish(); }
      @Override public void onDismissError() { open(); }
    });
  }

  /** 가족 코드는 브라우저마다 따로 저장되므로 여는 순서가 중요하다: 설치된 패밀리플랜 → 크롬 → 기본 브라우저 */
  private void open() {
    for (ComponentName c : installed()) {
      if (start(view().setComponent(new ComponentName(c.getPackageName(), META + "h2o.H2OTransparentLauncherActivity")))) return;  // 주소를 받아 여는 곳
      // 안드로이드 13부터 받는 쪽이 안 적어 둔 형식은 막히므로, 안 되면 아이콘을 누른 것과 똑같이 연다
      if (start(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER).setComponent(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))) return;
    }
    for (ComponentName c : targets(handlers(URL), handlers("https://example.com/"))) if (start(view().setComponent(c))) return;
    Toast.makeText(this, "전체 화면으로 쓰려면 크롬 메뉴에서 홈 화면에 추가 → 설치를 눌러 주세요", Toast.LENGTH_LONG).show();
    if (start(view().setPackage("com.android.chrome")) || start(view())) return;
    Toast.makeText(this, "패밀리플랜을 열 브라우저가 없어요", Toast.LENGTH_LONG).show();
    finish();
  }

  /** 크롬이 설치한 웹앱은 안에 제 주소(scope)를 적어 둔다. 안드로이드 12부터 주소로는 못 찾을 수 있어 이것을 먼저 본다 */
  private List<ComponentName> installed() {
    List<ComponentName> r = new ArrayList<>();
    PackageManager pm = getPackageManager();
    for (ResolveInfo x : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0)) {
      String p = x.activityInfo.packageName;
      try {
        Bundle m = pm.getApplicationInfo(p, PackageManager.GET_META_DATA).metaData;
        if (m == null || !(m.getString(META + "scope", "").startsWith(SCOPE) || m.getString(META + "startUrl", "").startsWith(SCOPE))) continue;
      } catch (PackageManager.NameNotFoundException e) { continue; }
      r.add(new ComponentName(p, x.activityInfo.name));
    }
    return r;
  }

  /** 우리 주소는 열지만 아무 주소나 여는 브라우저는 아닌 것 = 설치된 패밀리플랜 */
  static List<ComponentName> targets(List<ComponentName> ours, List<ComponentName> any) {
    Set<String> browsers = new HashSet<>();
    for (ComponentName c : any) browsers.add(c.getPackageName());
    List<ComponentName> r = new ArrayList<>();
    for (ComponentName c : ours) if (!browsers.contains(c.getPackageName())) r.add(c);
    return r;
  }

  private List<ComponentName> handlers(String url) {
    List<ComponentName> r = new ArrayList<>();
    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addCategory(Intent.CATEGORY_BROWSABLE);
    for (ResolveInfo x : getPackageManager().queryIntentActivities(i, PackageManager.MATCH_ALL))
      r.add(new ComponentName(x.activityInfo.packageName, x.activityInfo.name));
    return r;
  }

  private Intent view() {
    return new Intent(Intent.ACTION_VIEW, Uri.parse(URL)).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
  }

  private boolean start(Intent i) {
    try { startActivity(i); finish(); return true; } catch (RuntimeException e) { return false; }
  }
}
