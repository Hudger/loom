package com.hudger.loom;

import android.app.AlertDialog;
import android.app.DatePickerDialog;
import android.content.Context;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Shader;
import android.graphics.Typeface;
import android.graphics.drawable.*;
import android.os.Build;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.*;
import android.widget.*;
import java.util.ArrayList;
import java.util.List;
import java.util.WeakHashMap;
import java.util.function.Consumer;
import java.util.function.IntConsumer;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import static android.view.ViewGroup.LayoutParams.MATCH_PARENT;
import static android.view.ViewGroup.LayoutParams.WRAP_CONTENT;

/** One binding per host. The native Blood profile owns dimensions, color and print screen. */
public final class Loom {
    public enum Tone { INK, MUTED, ERROR, SUCCESS, WARNING, ACCENT }
    public enum Style { PRIMARY, QUIET, GHOST }

    private static final class Control {
        final int height, x, y, radius, size;
        Control(JSONObject spec) throws JSONException {
            height = spec.getInt("height");
            x = spec.getInt("padX");
            y = spec.getInt("padY");
            radius = spec.getInt("radius");
            size = spec.getInt("fontSize");
        }
    }

    private final Context context;
    private final JSONObject light, dark;
    private final Control primary, quiet, ghost, field;
    private final int target, radius, smallRadius, panelRadius, readingWidth, railWidth, splitWidth;
    private final int searchThreshold, cell;
    private final int[] plate = new int[16];
    private boolean night;
    private DatePickerDialog calendar;
    private EditText dateField;
    // Repaint live controls (including an open form), without retaining old pages or drafts.
    private final WeakHashMap<View, Consumer<View>> painters = new WeakHashMap<>();

    public Loom(Context context, JSONObject profile) throws JSONException {
        this.context = context;
        light = profile.getJSONObject("light");
        dark = profile.getJSONObject("dark");
        primary = new Control(profile.getJSONObject("primary"));
        quiet = new Control(profile.getJSONObject("quiet"));
        ghost = new Control(profile.getJSONObject("ghost"));
        field = new Control(profile.getJSONObject("field"));
        target = profile.getInt("target");
        radius = profile.getInt("radius");
        smallRadius = profile.getInt("smallRadius");
        panelRadius = profile.getInt("panelRadius");
        readingWidth = profile.getInt("readingWidth");
        railWidth = profile.getInt("railWidth");
        splitWidth = profile.getInt("splitWidth");
        searchThreshold = profile.getInt("searchThreshold");
        cell = profile.getInt("cell");
        JSONArray ranks = profile.getJSONArray("plate");
        for (int i = 0; i < plate.length; i++) plate[i] = ranks.getInt(i);
        configure(context.getResources().getConfiguration());
    }

    public void configure(Configuration config) {
        boolean next = (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        if (next == night) return;
        night = next;
        painters.forEach((view, paint) -> paint.accept(view));
        // The framework calendar resolves its colors only at creation.
        if (calendar != null && calendar.isShowing()) {
            DatePicker current = calendar.getDatePicker();
            EditText field = dateField;
            calendar.dismiss();
            showDate(field, current.getYear(), current.getMonth(), current.getDayOfMonth());
        }
    }

    private void bind(View view, Consumer<View> paint) {
        painters.put(view, paint);
        paint.accept(view);
    }

    public int dp(int value) {
        return Math.round(context.getResources().getDisplayMetrics().density * value);
    }

    private int rgb(String key) {
        try {
            return Color.BLACK | (night ? dark : light).getInt(key);
        } catch (JSONException e) {
            throw new IllegalArgumentException("Missing Loom color: " + key, e);
        }
    }

    private int color(Tone tone) {
        switch (tone) {
            case MUTED: return rgb("muted");
            case ERROR: return rgb("red");
            case SUCCESS: return rgb("green");
            case WARNING: return rgb("amber");
            case ACCENT: return rgb("accentText");
            default: return rgb("ink");
        }
    }

    public void systemBars(Window window) {
        window.setStatusBarColor(rgb("bg"));
        window.setNavigationBarColor(rgb("bg"));
        if (Build.VERSION.SDK_INT >= 30) {
            int flags = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            window.getInsetsController().setSystemBarsAppearance(night ? 0 : flags, flags);
        } else {
            window.getDecorView().setSystemUiVisibility(night ? 0 :
                View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
    }

    public int dialogTheme() {
        return night ? android.R.style.Theme_Material_Dialog_Alert
                     : android.R.style.Theme_Material_Light_Dialog_Alert;
    }

    public void wordmark(ImageView mark) {
        bind(mark, v -> {
            if (night) ((ImageView) v).setColorFilter(rgb("ink"));
            else ((ImageView) v).clearColorFilter();
        });
    }

    private GradientDrawable shape(int fill, int edge, int border, int rounding) {
        GradientDrawable d = new GradientDrawable();
        d.setColor(fill);
        d.setCornerRadius(dp(rounding));
        if (border > 0) d.setStroke(dp(border), edge);
        return d;
    }

    private StateListDrawable states(int fill, int edge, int rounding, boolean solid) {
        StateListDrawable d = new StateListDrawable();
        int border = edge == 0 ? 0 : 1;
        d.addState(new int[]{-android.R.attr.state_enabled}, shape(rgb("soft"), rgb("line"), border, rounding));
        d.addState(new int[]{android.R.attr.state_pressed},
            shape(rgb(solid ? "accentPress" : "hover"), edge, border, rounding));
        d.addState(new int[]{android.R.attr.state_focused},
            shape(fill, rgb(solid ? "onAccent" : "focus"), 2, rounding));
        d.addState(new int[]{android.R.attr.state_hovered},
            shape(rgb(solid ? "accentHover" : "hover"), edge, border, rounding));
        d.addState(new int[0], shape(fill, edge, border, rounding));
        return d;
    }

    private ColorStateList enabled(int ink) {
        return new ColorStateList(new int[][]{{-android.R.attr.state_enabled}, {}},
            new int[]{rgb("muted"), ink});
    }

    public TextView text(String value, int size, Tone tone) {
        TextView label = new TextView(context);
        label.setText(value);
        label.setTextSize(size);
        bind(label, v -> ((TextView) v).setTextColor(color(tone)));
        return label;
    }

    public TextView heading(String title, int size) {
        TextView label = text(title, size, Tone.INK);
        label.setTypeface(Typeface.SERIF);
        label.setLetterSpacing(-.025f);
        if (Build.VERSION.SDK_INT >= 28) label.setAccessibilityHeading(true);
        return label;
    }

    public TextView notice(String message, Tone tone) {
        TextView label = text(message, 14, tone);
        label.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        return label;
    }

    public TextView empty(String message) {
        TextView label = notice(message, Tone.MUTED);
        label.setTextSize(16);
        label.setPadding(0, dp(24), 0, dp(24));
        return label;
    }

    public TextView badge(String value, Tone tone) {
        TextView label = text(value, 13, tone);
        bind(label, v -> {
            v.setBackground(shape(rgb("soft"), 0, 0, smallRadius));
            ((TextView) v).setTextColor(color(tone));
        });
        label.setPadding(dp(8), dp(4), dp(8), dp(4));
        return label;
    }

    private void size(TextView view, Control spec) {
        view.setMinHeight(dp(Math.max(target, spec.height)));
        view.setMinimumHeight(dp(target));
        view.setMinWidth(dp(target));
        view.setMinimumWidth(dp(target));
        view.setPadding(dp(spec.x), dp(spec.y), dp(spec.x), dp(spec.y));
        view.setTextSize(spec.size);
    }

    public Button button(String label, Style style, Runnable action) {
        Button b = button(label, style);
        b.setOnClickListener(v -> action.run());
        return b;
    }

    /** For hosts that bind their listener after constructing a form. */
    public Button button(String label, Style style) {
        Button b = new Button(context, null, android.R.attr.borderlessButtonStyle);
        b.setStateListAnimator(null);
        b.setBackgroundTintList(null);
        b.setAllCaps(false);
        b.setSingleLine(false);
        b.setEllipsize(null);
        b.setLetterSpacing(0);
        b.setText(label);
        Control spec = style == Style.PRIMARY ? primary : style == Style.QUIET ? quiet : ghost;
        bind(b, v -> {
            boolean solid = style == Style.PRIMARY;
            boolean outlined = style == Style.QUIET;
            ((Button) v).setTextColor(enabled(rgb(solid ? "onAccent" : "accentText")));
            v.setBackground(states(solid ? rgb("accent") : outlined ? rgb("surface") : 0,
                outlined ? rgb("edge") : 0, spec.radius, solid));
        });
        size(b, spec);
        return b;
    }

    public CheckBox selection(String label, boolean selected, Consumer<Boolean> change) {
        CheckBox box = new CheckBox(context);
        box.setChecked(selected);
        box.setContentDescription(label);
        box.setMinWidth(dp(target));
        box.setMinHeight(dp(target));
        bind(box, v -> {
            ((CheckBox) v).setButtonTintList(enabled(rgb(selected ? "accent" : "muted")));
            v.setBackground(states(0, 0, radius, false));
        });
        box.setOnClickListener(v -> {
            box.setChecked(selected);
            change.accept(!selected);
        });
        return box;
    }

    public RadioButton choice(String label, boolean selected, Runnable choose) {
        RadioButton radio = new RadioButton(context);
        radio.setText(label);
        radio.setChecked(selected);
        radio.setMinHeight(dp(target));
        radio.setMinWidth(dp(target));
        bind(radio, v -> {
            ((RadioButton) v).setButtonTintList(enabled(rgb(selected ? "accent" : "muted")));
            ((RadioButton) v).setTextColor(enabled(rgb("ink")));
            v.setBackground(states(0, 0, radius, false));
        });
        radio.setOnClickListener(v -> {
            radio.setChecked(selected);
            if (!selected) choose.run();
        });
        return radio;
    }

    public LinearLayout counter(String label, int value, int min, int max, IntConsumer change) {
        LinearLayout row = row();
        Button less = button("−", Style.QUIET, () -> change.accept(value - 1));
        Button more = button("+", Style.QUIET, () -> change.accept(value + 1));
        less.setEnabled(value > min);
        more.setEnabled(value < max);
        less.setContentDescription("Decrease " + label);
        more.setContentDescription("Increase " + label);
        TextView number = text(Integer.toString(value), 16, Tone.INK);
        number.setContentDescription(label + ": " + value);
        number.setGravity(Gravity.CENTER);
        number.setMinWidth(dp(target));
        row.addView(less);
        row.addView(number);
        row.addView(more);
        return row;
    }

    public LinearLayout form() {
        LinearLayout form = column();
        form.setPadding(dp(24), dp(8), dp(24), dp(8));
        bind(form, v -> v.setBackground(shape(rgb("raised"), 0, 0, panelRadius)));
        return form;
    }

    /** Keep the native IME, buttons and scroll position when switching palettes mid-edit. */
    public AlertDialog formDialog(String title, LinearLayout form, String cancel, String submit) {
        return dialog(title, form, cancel, submit, null);
    }

    public void confirm(String title, CharSequence message, String cancel, String submit,
                        android.content.DialogInterface.OnClickListener accept) {
        LinearLayout body = form();
        body.addView(text(message.toString(), 16, Tone.INK));
        dialog(title, body, cancel, submit, accept).show();
    }

    private AlertDialog dialog(String title, LinearLayout form, String cancel, String submit,
                               android.content.DialogInterface.OnClickListener accept) {
        TextView header = heading(title, 22);
        header.setPadding(dp(24), dp(20), dp(24), dp(8));
        ScrollView scroll = new ScrollView(context);
        scroll.addView(form);
        AlertDialog dialog = new AlertDialog.Builder(context, dialogTheme())
            .setCustomTitle(header).setView(scroll)
            .setNegativeButton(cancel, null).setPositiveButton(submit, accept).create();
        dialog.create();
        bind(dialog.getWindow().getDecorView(), v -> {
            Drawable background = v.getBackground();
            if (background != null) background.mutate().setTint(rgb("raised"));
        });
        for (int id : new int[]{AlertDialog.BUTTON_NEGATIVE, AlertDialog.BUTTON_POSITIVE}) {
            Button b = dialog.getButton(id);
            b.setAllCaps(false);
            b.setMinHeight(dp(target));
            bind(b, v -> ((Button) v).setTextColor(enabled(rgb("accentText"))));
        }
        return dialog;
    }

    private void attach(LinearLayout parent, EditText edit, String label) {
        edit.setId(View.generateViewId());
        edit.setSaveEnabled(false);
        edit.setBackgroundTintList(null);
        bind(edit, v -> {
            EditText input = (EditText) v;
            input.setTextColor(enabled(rgb("ink")));
            input.setHintTextColor(rgb("muted"));
            input.setBackground(states(rgb("surface"), rgb("fieldEdge"), field.radius, false));
            if (input instanceof AutoCompleteTextView)
                ((AutoCompleteTextView) input).setDropDownBackgroundDrawable(
                    shape(rgb("raised"), rgb("edge"), 1, radius));
        });
        size(edit, field);
        if (label != null) {
            TextView title = text(label, 14, Tone.INK);
            title.setPadding(0, dp(12), 0, dp(4));
            title.setLabelFor(edit.getId());
            parent.addView(title);
        }
        parent.addView(edit, MATCH_PARENT, WRAP_CONTENT);
    }

    public EditText field(LinearLayout parent, String label, String value, int inputType) {
        EditText edit = new EditText(context);
        edit.setSingleLine((inputType & InputType.TYPE_TEXT_FLAG_MULTI_LINE) == 0);
        edit.setInputType(inputType);
        edit.setText(value);
        attach(parent, edit, label);
        return edit;
    }

    /** ISO date field with an explicit clear action for optional dates. */
    public EditText date(LinearLayout parent, String label, String value, String hint) {
        EditText edit = field(parent, label, value, InputType.TYPE_CLASS_TEXT);
        edit.setHint(hint);
        edit.setKeyListener(null);
        edit.setFocusable(true);
        edit.setFocusableInTouchMode(false);
        edit.setOnClickListener(v -> {
            java.time.LocalDate day = edit.length() == 0 ? java.time.LocalDate.now()
                : java.time.LocalDate.parse(edit.getText().toString());
            showDate(edit, day.getYear(), day.getMonthValue() - 1, day.getDayOfMonth());
        });
        return edit;
    }

    private void showDate(EditText edit, int year, int month, int day) {
        Context themed = new ContextThemeWrapper(context,
            night ? android.R.style.Theme_Material : android.R.style.Theme_Material_Light);
        DatePickerDialog picker = new DatePickerDialog(themed,
            (view, y, m, d) -> edit.setText(java.time.LocalDate.of(y, m + 1, d).toString()), year, month, day);
        picker.setButton(AlertDialog.BUTTON_NEUTRAL, "Clear", (d, w) -> edit.setText(""));
        picker.setOnDismissListener(d -> {
            if (calendar == picker) {
                calendar = null;
                dateField = null;
            }
        });
        calendar = picker;
        dateField = edit;
        picker.show();
    }

    public EditText search(LinearLayout parent, String hint, String query, Consumer<String> change) {
        EditText edit = field(parent, null, query, InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        edit.setHint(hint);
        edit.setContentDescription(hint);
        edit.setImeOptions(android.view.inputmethod.EditorInfo.IME_ACTION_SEARCH);
        edit.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) { change.accept(s.toString()); }
            public void afterTextChanged(Editable e) {}
        });
        return edit;
    }

    public AutoCompleteTextView selector(LinearLayout parent, String label, List<String> options, String initial) {
        AutoCompleteTextView edit = new AutoCompleteTextView(context);
        edit.setSingleLine();
        edit.setThreshold(1);
        edit.setSelectAllOnFocus(true);
        edit.setAdapter(new ArrayAdapter<String>(context, android.R.layout.simple_dropdown_item_1line,
                                                new ArrayList<>(options)) {
            @Override public View getView(int position, View recycled, ViewGroup group) {
                TextView option = recycled == null ? new TextView(context) : (TextView) recycled;
                option.setText(getItem(position));
                option.setPadding(dp(12), dp(8), dp(12), dp(8));
                option.setGravity(Gravity.CENTER_VERTICAL);
                option.setMinHeight(dp(target));
                option.setTextColor(rgb("ink"));
                option.setBackground(states(rgb("raised"), 0, 0, false));
                return option;
            }
        });
        edit.setText(initial, false);
        if (options.size() < searchThreshold) {
            edit.setKeyListener(null);
            edit.setFocusable(true);
            edit.setFocusableInTouchMode(false);
            edit.setSelectAllOnFocus(false);
        }
        edit.setOnClickListener(v -> edit.showDropDown());
        edit.setOnFocusChangeListener((v, focused) -> {
            if (focused && !edit.isInTouchMode()) edit.showDropDown();
        });
        attach(parent, edit, label);
        return edit;
    }

    public LinearLayout column() {
        LinearLayout layout = new LinearLayout(context);
        layout.setOrientation(LinearLayout.VERTICAL);
        return layout;
    }

    public LinearLayout row() {
        LinearLayout layout = new LinearLayout(context);
        layout.setGravity(Gravity.CENTER_VERTICAL);
        return layout;
    }

    public static LinearLayout.LayoutParams share() {
        return new LinearLayout.LayoutParams(0, WRAP_CONTENT, 1);
    }

    public void divide(LinearLayout parent) {
        View line = new View(context);
        bind(line, v -> v.setBackgroundColor(rgb("line")));
        parent.addView(line, MATCH_PARENT, Math.max(1, dp(1)));
    }

    /** Stack trailing actions when they would crowd the leading name or heading. */
    public LinearLayout adaptiveRow(LinearLayout parent, View leading, int minWidth) {
        LinearLayout row = new LinearLayout(context) {
            @Override protected void onMeasure(int w, int h) {
                int required = dp(minWidth);
                for (int i = 1; i < getChildCount(); i++) {
                    View child = getChildAt(i);
                    child.measure(MeasureSpec.UNSPECIFIED, MeasureSpec.UNSPECIFIED);
                    required += child.getMeasuredWidth();
                }
                boolean stack = required > MeasureSpec.getSize(w);
                setOrientation(stack ? VERTICAL : HORIZONTAL);
                LayoutParams p = (LayoutParams) leading.getLayoutParams();
                p.width = stack ? MATCH_PARENT : 0;
                p.weight = stack ? 0 : 1;
                super.onMeasure(w, h);
            }
        };
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.addView(leading, share());
        parent.addView(row, MATCH_PARENT, WRAP_CONTENT);
        return row;
    }

    public LinearLayout record(LinearLayout parent, String title, String detail, View selection, Runnable open) {
        LinearLayout labels = column();
        labels.setPaddingRelative(dp(4), dp(12), dp(4), dp(12));
        labels.setMinimumHeight(dp(Math.max(target, 64)));
        labels.setGravity(Gravity.CENTER_VERTICAL);
        TextView name = text(title, 16, Tone.INK);
        name.setTypeface(Typeface.create("sans-serif-medium", 0));
        labels.addView(name);
        if (!detail.isEmpty()) labels.addView(text(detail, 14, Tone.MUTED));
        labels.setFocusable(true);
        labels.setOnClickListener(v -> open.run());
        bind(labels, v -> v.setBackground(states(0, 0, radius, false)));
        LinearLayout main = row();
        if (selection != null) main.addView(selection);
        main.addView(labels, share());
        LinearLayout actions = adaptiveRow(parent, main, 160);
        divide(parent);
        return actions;
    }

    public void disclosure(LinearLayout row) {
        TextView arrow = text("›", 22, Tone.MUTED);
        arrow.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        row.addView(arrow);
    }

    public LinearLayout segments(String[] labels, int selected, IntConsumer select) {
        LinearLayout group = row();
        for (int i = 0; i < labels.length; i++) group.addView(tab(labels[i], i, selected, select), share());
        return group;
    }

    private Button tab(String label, int index, int selected, IntConsumer select) {
        Button b = button(label, Style.GHOST, () -> select.accept(index));
        b.setSelected(index == selected);
        b.setPadding(dp(6), dp(8), dp(6), dp(8));
        bind(b, v -> {
            ((Button) v).setTextColor(enabled(rgb(v.isSelected() ? "accentText" : "muted")));
            v.setBackground(states(v.isSelected() ? rgb("soft") : 0, 0, radius, false));
        });
        return b;
    }

    public LinearLayout progress(int value, int total, double fraction, String label) {
        LinearLayout group = column();
        TextView caption = text(label, 14, Tone.MUTED);
        caption.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        group.addView(caption);
        ProgressBar bar = new ProgressBar(context, null, android.R.attr.progressBarStyleHorizontal);
        bar.setIndeterminate(false);
        bar.setMax(Math.max(1, total));
        bar.setContentDescription(label);
        bar.setProgressTintList(null);
        bar.setProgressBackgroundTintList(null);
        bind(bar, v -> {
            ProgressBar meter = (ProgressBar) v;
            int pitch = Math.max(1, dp(cell));
            Bitmap tile = Bitmap.createBitmap(4 * pitch, 4 * pitch, Bitmap.Config.ARGB_8888);
            tile.setDensity(context.getResources().getDisplayMetrics().densityDpi);
            for (int y = 0; y < tile.getHeight(); y++)
                for (int x = 0; x < tile.getWidth(); x++) {
                    int rank = plate[(y / pitch) * 4 + x / pitch];
                    tile.setPixel(x, y, rank < 7 + 2 * (y / pitch) ? rgb("accent") : rgb("soft"));
                }
            BitmapDrawable ink = new BitmapDrawable(context.getResources(), tile);
            ink.setTileModeXY(Shader.TileMode.REPEAT, Shader.TileMode.REPEAT);
            ink.setFilterBitmap(false);
            ClipDrawable fill = new ClipDrawable(ink, Gravity.START, ClipDrawable.HORIZONTAL);
            LayerDrawable layers = new LayerDrawable(new Drawable[]{new ColorDrawable(rgb("soft")), fill});
            layers.setId(0, android.R.id.background);
            layers.setId(1, android.R.id.progress);
            meter.setProgressDrawable(layers);
            meter.setProgress(Math.max(0, Math.min(total, value)));
            fill.setLevel(total <= 0 ? 0 : (int) Math.round(Math.min(1, Math.max(0, fraction)) * 10000));
        });
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(MATCH_PARENT, 4 * Math.max(1, dp(cell)));
        p.topMargin = dp(8);
        group.addView(bar, p);
        return group;
    }

    /** Both navigation layouts share one reading column. Resizing never replaces its view tree. */
    public LinearLayout screen(LinearLayout page, String[] tabs, int selected, IntConsumer select) {
        ScrollView rail = new ScrollView(context);
        LinearLayout column = column();
        HorizontalScrollView bottom = new HorizontalScrollView(context);
        LinearLayout root = new LinearLayout(context) {
            @Override protected void onMeasure(int width, int height) {
                boolean wide = MeasureSpec.getSize(width) - getPaddingLeft() - getPaddingRight() >= dp(splitWidth);
                rail.setVisibility(tabs.length > 0 && wide ? VISIBLE : GONE);
                bottom.setVisibility(tabs.length > 0 && !wide ? VISIBLE : GONE);
                super.onMeasure(width, height);
            }
        };
        bind(root, v -> v.setBackgroundColor(rgb("bg")));
        bind(rail, v -> v.setBackgroundColor(rgb("surface")));
        bind(bottom, v -> v.setBackgroundColor(rgb("surface")));
        LinearLayout list = column();
        list.setPadding(dp(16), dp(32), dp(16), dp(16));
        LinearLayout strip = row();
        for (int i = 0; i < tabs.length; i++) {
            Button route = tab(tabs[i], i, selected, select);
            route.setGravity(Gravity.START | Gravity.CENTER_VERTICAL);
            route.setPaddingRelative(dp(16), dp(8), dp(16), dp(8));
            list.addView(route, MATCH_PARENT, WRAP_CONTENT);
            Button item = tab(tabs[i], i, selected, select);
            item.setTextSize(13);
            strip.addView(item, new LinearLayout.LayoutParams(WRAP_CONTENT, WRAP_CONTENT, 1));
            if (i == selected) {
                bottom.addOnLayoutChangeListener((view, left, top, right, end, oldLeft, oldTop, oldRight, oldEnd) -> {
                    if (view.getWidth() > 0) {
                        bottom.scrollTo(Math.max(0, item.getRight() - view.getWidth()), 0);
                    }
                });
            }
        }
        rail.addView(list);
        bottom.setFillViewport(true);
        bottom.addView(strip);
        root.addView(rail, dp(railWidth), MATCH_PARENT);
        root.addView(column, new LinearLayout.LayoutParams(0, MATCH_PARENT, 1));
        ScrollView scroll = new ScrollView(context);
        scroll.setFillViewport(true);
        FrameLayout center = new FrameLayout(context) {
            @Override protected void onMeasure(int w, int h) {
                page.getLayoutParams().width = Math.min(MeasureSpec.getSize(w), dp(readingWidth));
                super.onMeasure(w, h);
            }
        };
        center.addView(page, new FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT, Gravity.CENTER_HORIZONTAL));
        scroll.addView(center);
        column.addView(scroll, new LinearLayout.LayoutParams(MATCH_PARENT, 0, 1));
        column.addView(bottom, MATCH_PARENT, WRAP_CONTENT);
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            } else {
                view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            }
            return insets;
        });
        return root;
    }
}
