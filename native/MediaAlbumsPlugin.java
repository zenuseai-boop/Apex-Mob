package com.apexcut.mobile;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Lets the Add Media page show the phone's Gallery albums (folders) exactly like the Gallery app does.
 *  albums() -> every folder that holds video / photo / audio, items() -> the files of one folder, thumb() -> a small JPEG (data URL),
 *  copy() / drop() -> fallback that copies a content:// file into the app cache so the web layer can read it. */
@CapacitorPlugin(name = "MediaAlbums", permissions = {
        @Permission(alias = "media", strings = { Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO }),
        @Permission(alias = "audio", strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = "legacy", strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
})
public class MediaAlbumsPlugin extends Plugin {

    private static final String[] KS = { "vid", "img", "aud" };
    private final ExecutorService pool = Executors.newFixedThreadPool(4);

    /* ---------------- permissions ---------------- */
    private boolean new33() { return Build.VERSION.SDK_INT >= 33; }
    private String viAlias() { return new33() ? "media" : "legacy"; }
    private boolean gVI() { return getPermissionState(viAlias()) == PermissionState.GRANTED; }
    private boolean gA() { return new33() ? getPermissionState("audio") == PermissionState.GRANTED : gVI(); }
    private boolean wantsVI(String kinds) { return kinds.contains("vid") || kinds.contains("img"); }
    private boolean wantsA(String kinds) { return kinds.contains("aud"); }

    /** true = go ahead; false = a permission dialog was started (the call continues in permCb) */
    private boolean ensure(PluginCall call, String kinds) {
        if (wantsVI(kinds) && !gVI()) { requestPermissionForAlias(viAlias(), call, "permCb"); return false; }
        if (!wantsVI(kinds) && wantsA(kinds) && !gA()) { requestPermissionForAlias(new33() ? "audio" : "legacy", call, "permCb"); return false; }
        return true;
    }

    /** the kinds we are really allowed to read right now (audio is dropped silently while only the audio permission is missing) */
    private String effective(String kinds) {
        StringBuilder sb = new StringBuilder();
        if (kinds.contains("vid") && gVI()) sb.append("vid,");
        if (kinds.contains("img") && gVI()) sb.append("img,");
        if (kinds.contains("aud") && gA()) sb.append("aud,");
        return sb.toString();
    }

    @PermissionCallback
    private void permCb(PluginCall call) {
        String m = call.getMethodName();
        String kinds = call.getString("kinds", "vid,img");
        if (effective(kinds).length() == 0 || (wantsVI(kinds) && !gVI())) { call.reject("PERMISSION"); return; }
        if ("albums".equals(m)) runAlbums(call, kinds);
        else if ("items".equals(m)) runItems(call, kinds);
        else call.reject("PERMISSION");
    }

    /* ---------------- helpers ---------------- */
    private Uri base(int k) {
        return k == 0 ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI
                : k == 1 ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                : MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
    }

    private int kindIndex(String k) {
        for (int i = 0; i < 3; i++) if (KS[i].equals(k)) return i;
        return -1;
    }

    /** folder key of a row: "DCIM/Camera" (no trailing slash) */
    private String folderKey(Cursor c, int iFolder) {
        String s = iFolder >= 0 ? c.getString(iFolder) : null;
        if (s == null) return "";
        if (Build.VERSION.SDK_INT < 29) { int i = s.lastIndexOf('/'); s = i > 0 ? s.substring(0, i) : ""; }
        while (s.endsWith("/")) s = s.substring(0, s.length() - 1);
        return s;
    }

    private String lastSeg(String key) {
        if (key.length() == 0) return "Storage";
        int i = key.lastIndexOf('/');
        return i >= 0 ? key.substring(i + 1) : key;
    }

    private String parentSeg(String key) {
        int i = key.lastIndexOf('/');
        if (i <= 0) return "";
        return lastSeg(key.substring(0, i));
    }

    private String folderCol() { return Build.VERSION.SDK_INT >= 29 ? "relative_path" : "_data"; }

    private static class Al {
        String key, name, parent;
        int[] n = new int[3];
        long[] cover = { -1, -1, -1 };
        long d = 0;
    }

    /* ---------------- albums ---------------- */
    @PluginMethod
    public void albums(PluginCall call) {
        String kinds = call.getString("kinds", "vid,img");
        if (!ensure(call, kinds)) return;
        runAlbums(call, kinds);
    }

    private void runAlbums(final PluginCall call, String kinds) {
        final String eff = effective(kinds);
        if (eff.length() == 0) { call.reject("PERMISSION"); return; }
        pool.execute(new Runnable() {
            @Override public void run() {
                try {
                    ContentResolver cr = getContext().getContentResolver();
                    Map<String, Al> map = new LinkedHashMap<String, Al>();
                    int[] tot = new int[3];
                    boolean[] did = new boolean[3];
                    for (int k = 0; k < 3; k++) {
                        if (!eff.contains(KS[k])) continue;
                        Cursor c = null;
                        try {
                            c = cr.query(base(k), new String[] { "_id", folderCol(), "date_added" }, null, null, "date_added DESC");
                            if (c == null) continue;
                            did[k] = true;
                            int iId = c.getColumnIndex("_id"), iF = c.getColumnIndex(folderCol()), iD = c.getColumnIndex("date_added");
                            while (c.moveToNext()) {
                                String key = folderKey(c, iF);
                                String nm = lastSeg(key);
                                if (nm.startsWith(".")) continue;
                                Al a = map.get(key);
                                if (a == null) { a = new Al(); a.key = key; a.name = nm; a.parent = parentSeg(key); map.put(key, a); }
                                a.n[k]++;
                                tot[k]++;
                                long d = iD >= 0 ? c.getLong(iD) : 0;
                                if (a.cover[k] < 0) a.cover[k] = c.getLong(iId);
                                if (d > a.d) a.d = d;
                            }
                        } finally { if (c != null) c.close(); }
                    }
                    List<Al> list = new ArrayList<Al>(map.values());
                    Collections.sort(list, new Comparator<Al>() {
                        @Override public int compare(Al x, Al y) { return x.d == y.d ? 0 : (x.d < y.d ? 1 : -1); }
                    });
                    JSArray arr = new JSArray();
                    for (Al a : list) {
                        JSObject o = new JSObject(), n = new JSObject(), cv = new JSObject();
                        o.put("key", a.key); o.put("name", a.name); o.put("parent", a.parent); o.put("d", a.d);
                        for (int k = 0; k < 3; k++) {
                            if (a.n[k] > 0) { n.put(KS[k], a.n[k]); cv.put(KS[k], String.valueOf(a.cover[k])); }
                        }
                        o.put("n", n); o.put("c", cv);
                        arr.put(o);
                    }
                    JSObject t = new JSObject();
                    for (int k = 0; k < 3; k++) if (did[k]) t.put(KS[k], tot[k]);
                    JSObject r = new JSObject();
                    r.put("albums", arr); r.put("tot", t);
                    call.resolve(r);
                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? "Could not read albums" : e.getMessage());
                }
            }
        });
    }

    /* ---------------- items of one folder ---------------- */
    @PluginMethod
    public void items(PluginCall call) {
        String kinds = call.getString("kinds", "vid,img");
        if (!ensure(call, kinds)) return;
        runItems(call, kinds);
    }

    private static class Row { long d; JSObject o; }

    private void runItems(final PluginCall call, String kinds) {
        final String eff = effective(kinds);
        final String key = call.getString("key", "");
        if (eff.length() == 0) { call.reject("PERMISSION"); return; }
        pool.execute(new Runnable() {
            @Override public void run() {
                try {
                    ContentResolver cr = getContext().getContentResolver();
                    List<Row> rows = new ArrayList<Row>();
                    boolean q = Build.VERSION.SDK_INT >= 29;
                    for (int k = 0; k < 3; k++) {
                        if (!eff.contains(KS[k])) continue;
                        String[] proj = k == 1
                                ? new String[] { "_id", "_display_name", "date_added", "_size", "mime_type", folderCol() }
                                : new String[] { "_id", "_display_name", "date_added", "_size", "mime_type", folderCol(), "duration" };
                        String sel = q ? "relative_path=?" : "_data LIKE ?";
                        String[] args = new String[] { q ? (key.length() == 0 ? "" : key + "/") : (key + "/%") };
                        Cursor c = null;
                        try {
                            c = cr.query(base(k), proj, sel, args, "date_added DESC");
                            if (c == null) continue;
                            int iId = c.getColumnIndex("_id"), iN = c.getColumnIndex("_display_name"), iD = c.getColumnIndex("date_added"),
                                    iS = c.getColumnIndex("_size"), iM = c.getColumnIndex("mime_type"), iF = c.getColumnIndex(folderCol()), iU = c.getColumnIndex("duration");
                            while (c.moveToNext()) {
                                if (!q && !folderKey(c, iF).equals(key)) continue;   /* LIKE also matches sub folders on old phones */
                                long id = c.getLong(iId);
                                JSObject o = new JSObject();
                                o.put("id", String.valueOf(id));
                                o.put("k", KS[k]);
                                o.put("name", iN >= 0 && c.getString(iN) != null ? c.getString(iN) : ("file" + id));
                                o.put("size", iS >= 0 ? c.getLong(iS) : 0);
                                o.put("mime", iM >= 0 && c.getString(iM) != null ? c.getString(iM) : "");
                                o.put("dur", (k != 1 && iU >= 0) ? c.getLong(iU) / 1000.0 : 0);
                                o.put("uri", ContentUris.withAppendedId(base(k), id).toString());
                                Row r = new Row();
                                r.d = iD >= 0 ? c.getLong(iD) : 0;
                                r.o = o;
                                rows.add(r);
                            }
                        } finally { if (c != null) c.close(); }
                    }
                    Collections.sort(rows, new Comparator<Row>() {
                        @Override public int compare(Row x, Row y) { return x.d == y.d ? 0 : (x.d < y.d ? 1 : -1); }
                    });
                    JSArray arr = new JSArray();
                    for (Row r : rows) arr.put(r.o);
                    JSObject res = new JSObject();
                    res.put("items", arr);
                    call.resolve(res);
                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? "Could not read the folder" : e.getMessage());
                }
            }
        });
    }

    /* ---------------- thumbnail (JPEG data URL) ---------------- */
    @PluginMethod
    public void thumb(final PluginCall call) {
        final int k = kindIndex(call.getString("k", "img"));
        final String ids = call.getString("id", "");
        final int sz = Math.max(96, Math.min(640, call.getInt("size", 320)));
        if (k < 0 || k == 2 || ids.length() == 0 || !gVI()) { call.reject("No thumbnail"); return; }
        pool.execute(new Runnable() {
            @Override public void run() {
                try {
                    long id = Long.parseLong(ids);
                    ContentResolver cr = getContext().getContentResolver();
                    Bitmap bm;
                    if (Build.VERSION.SDK_INT >= 29) {
                        bm = cr.loadThumbnail(ContentUris.withAppendedId(base(k), id), new Size(sz, sz), null);
                    } else if (k == 0) {
                        bm = MediaStore.Video.Thumbnails.getThumbnail(cr, id, MediaStore.Video.Thumbnails.MINI_KIND, null);
                    } else {
                        bm = MediaStore.Images.Thumbnails.getThumbnail(cr, id, MediaStore.Images.Thumbnails.MINI_KIND, null);
                    }
                    if (bm == null) { call.reject("No thumbnail"); return; }
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    bm.compress(Bitmap.CompressFormat.JPEG, 74, bo);
                    JSObject r = new JSObject();
                    r.put("data", "data:image/jpeg;base64," + Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
                    call.resolve(r);
                } catch (Exception e) {
                    call.reject("No thumbnail");
                }
            }
        });
    }

    /* ---------------- fallback: copy a content:// file into the app cache ---------------- */
    @PluginMethod
    public void copy(final PluginCall call) {
        final String uri = call.getString("uri");
        final String name = call.getString("name", "media");
        if (uri == null) { call.reject("No file"); return; }
        pool.execute(new Runnable() {
            @Override public void run() {
                try {
                    File dir = new File(getContext().getCacheDir(), "apex-import");
                    if (!dir.exists() && !dir.mkdirs()) { call.reject("Could not create the cache folder"); return; }
                    File out = new File(dir, System.nanoTime() + "_" + name.replaceAll("[^A-Za-z0-9._-]", "_"));
                    InputStream in = getContext().getContentResolver().openInputStream(Uri.parse(uri));
                    if (in == null) { call.reject("Could not open the file"); return; }
                    OutputStream os = new java.io.FileOutputStream(out);
                    byte[] buf = new byte[1 << 16];
                    int n;
                    while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                    os.flush(); os.close(); in.close();
                    JSObject r = new JSObject();
                    r.put("path", out.getAbsolutePath());
                    call.resolve(r);
                } catch (Exception e) {
                    call.reject(e.getMessage() == null ? "Copy failed" : e.getMessage());
                }
            }
        });
    }

    @PluginMethod
    public void drop(PluginCall call) {
        String p = call.getString("path");
        try {
            File dir = new File(getContext().getCacheDir(), "apex-import");
            if (p != null) {
                File f = new File(p);
                if (f.getCanonicalPath().startsWith(dir.getCanonicalPath())) f.delete();
            }
        } catch (Exception ignored) {}
        call.resolve();
    }
}
