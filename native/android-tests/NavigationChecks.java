package com.hudger.loom;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.res.Configuration;
import android.graphics.Rect;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.Arrays;
import org.json.JSONException;
import org.json.JSONObject;

/** Run on an Android host's UI thread, never included in the app's source set. */
public final class NavigationChecks {
    private NavigationChecks() {}

    private static void check(boolean ok, String reason) {
        if (!ok) throw new AssertionError(reason);
    }

    private static View visible(View view, String name) {
        if (view.getVisibility() != View.VISIBLE) return null;
        if (name.equals(view.getContentDescription())) return view;
        if (view instanceof Button && name.contentEquals(((Button) view).getText())) return view;
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) {
                View found = visible(group.getChildAt(i), name);
                if (found != null) return found;
            }
        }
        return null;
    }

    private static void layout(View root, int width, int height) {
        root.measure(View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY));
        root.layout(0, 0, width, height);
    }

    private static void resize(Loom ui, int breakpoint, boolean empty) {
        LinearLayout page = ui.column();
        View switcher = ui.adaptiveSegments(new String[]{"Schedule", "Customers", "Invoices", "Requests"}, 0, i -> {});
        page.addView(switcher, -1, -2);
        int[] clicked = {-1, -1};
        Loom.IslandRoutes phone = new Loom.IslandRoutes(new String[]{"Home", "Work", "More"}, null,
                2, i -> clicked[0] = i);
        String[] rail = new String[empty ? 0 : 12];
        Arrays.setAll(rail, i -> "Route " + i);
        Loom.IslandRoutes tablet = new Loom.IslandRoutes(rail, null, 11, i -> clicked[1] = i);
        LinearLayout root = ui.islandScreen(page, phone, tablet, switcher);
        int height = ui.dp(380);
        layout(root, ui.dp(320), height);
        check(switcher.getHeight() >= ui.dp(96), "long labels should wrap");
        layout(root, breakpoint - 1, height);
        check(switcher.getVisibility() == View.VISIBLE && clicked[0] == -1, "narrow layout must not send");
        check(visible(root, "Route 0") == null, "hidden rail");
        check(visible(root, "Work").performClick() && clicked[0] == 1, "compact index");
        layout(root, breakpoint, height);
        check(clicked[1] == -1 && clicked[0] == 1, "resize must not send");
        check((switcher.getVisibility() == View.VISIBLE) == empty, "hide the switcher only with a rail");
        if (empty) {
            check(visible(root, "Work") != null, "empty rail must not hide compact navigation");
        } else {
            check(visible(root, "Work") == null, "hidden island");
            View end = visible(root, "Route 11");
            check(end.performClick() && clicked[1] == 11, "wide index");
        }
        layout(root, breakpoint - 1, height);
        check(switcher.getVisibility() == View.VISIBLE && visible(root, "More") != null, "restore compact controls");
    }

    private static void enlarged(Context context, JSONObject profile, float scale, boolean rtl) throws JSONException {
        Configuration config = new Configuration(context.getResources().getConfiguration());
        config.fontScale = scale;
        Loom ui = new Loom(context.createConfigurationContext(config), profile);
        String[] labels = {"Overview", "Sales", "Work", "Directory", "Account"};
        int[] tapped = {-1};
        LinearLayout root = ui.islandScreen(ui.column(), labels, null, 3, i -> tapped[0] = i);
        root.setLayoutDirection(rtl ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);
        int width = ui.dp(320);
        layout(root, width, ui.dp(640));
        Rect[] bounds = new Rect[labels.length];
        for (int i = 0; i < labels.length; i++) {
            ViewGroup tab = (ViewGroup) visible(root, labels[i]);
            Rect box = new Rect(0, 0, tab.getWidth(), tab.getHeight());
            root.offsetDescendantRectToMyCoords(tab, box);
            check(box.width() >= ui.dp(48) && box.height() >= ui.dp(48), "touch target");
            check(box.left >= ui.dp(12) && box.right <= width - ui.dp(12), "all tabs visible at once");
            for (int j = 0; j < i; j++) check(!Rect.intersects(box, bounds[j]), "overlapping tabs");
            bounds[i] = box;
            TextView title = (TextView) tab.getChildAt(1);
            check(title.getLayout() != null && title.getLayout().getEllipsisCount(0) == 0, "title layout");
            check(title.getLayout().getLineWidth(0) <= title.getWidth() + 1, "clipped label");
            check(tab.isSelected() == (i == 3), "current destination");
        }
        boolean mirrors = (context.getApplicationInfo().flags & ApplicationInfo.FLAG_SUPPORTS_RTL) != 0;
        check((bounds[0].left > bounds[1].left) == (rtl && mirrors),
            "Expected " + (rtl && mirrors ? "RTL" : "LTR") + " layout, saw " + Arrays.toString(bounds));
        check((bounds[0].top < bounds[4].top) == (scale > 1), "reflow only when needed");
        check(tapped[0] == -1 && visible(root, "Account").performClick() && tapped[0] == 4,
            "preserve the last index across rows");
    }

    public static void verify(Context context, JSONObject profile) throws JSONException {
        enlarged(context, profile, 1f, false);
        enlarged(context, profile, 1.55f, false);
        enlarged(context, profile, 2f, true);
        JSONObject legacy = new JSONObject(profile.toString());
        legacy.remove("island");
        for (JSONObject settings : new JSONObject[]{profile, legacy}) {
            Loom ui = new Loom(context, settings);
            int breakpoint = ui.dp(settings.getInt("splitWidth"));
            resize(ui, breakpoint, false);
            resize(ui, breakpoint, true);
        }
    }
}
