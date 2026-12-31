package com.pengopal.ledger;

import android.Manifest;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.Settings;
import android.provider.Telephony;
import com.getcapacitor.*;
import com.getcapacitor.annotation.*;
import java.util.*;

@CapacitorPlugin(name="Sms", permissions=@Permission(alias="sms", strings={Manifest.permission.READ_SMS}))
public class Sms extends Plugin {
    private static final Uri INBOX=Telephony.Sms.Inbox.CONTENT_URI;

    @PluginMethod public void settings(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,Uri.parse("package:"+getContext().getPackageName())));
        call.resolve();
    }

    private boolean allowed(PluginCall call) {
        if (getPermissionState("sms")==PermissionState.GRANTED) return true;
        call.reject("SMS access is off","DENIED");
        return false;
    }

    /** Business senders only (names and short codes), without message text. */
    @PluginMethod public void chats(PluginCall call) {
        if (!allowed(call)) return;
        new Thread(()->{
            Map<String,Integer> counts=new LinkedHashMap<>();
            try (Cursor c=getContext().getContentResolver().query(INBOX,new String[]{"address"},null,null,"date DESC")) {
                while (c!=null && c.moveToNext()) {
                    String from=c.getString(0);
                    if (from==null || from.replaceAll("[^0-9]","").length()>6 && !from.matches(".*[A-Za-z].*")) continue;
                    Integer n=counts.get(from);
                    counts.put(from,n==null ? 1 : n+1);
                }
            } catch (Exception e) { call.reject("Could not read message senders"); return; }
            JSArray list=new JSArray();
            for (Map.Entry<String,Integer> e : counts.entrySet()) {
                JSObject o=new JSObject(); o.put("from",e.getKey()); o.put("count",e.getValue()); list.put(o);
            }
            JSObject out=new JSObject(); out.put("chats",list); call.resolve(out);
        }).start();
    }

    /** Messages from the given senders only, received at or after `since`. */
    @PluginMethod public void read(PluginCall call) {
        if (!allowed(call)) return;
        List<String> from=new ArrayList<>();
        try { for (Object o : call.getArray("from",new JSArray()).toList()) from.add(String.valueOf(o)); }
        catch (org.json.JSONException e) { call.reject("Invalid senders"); return; }
        if (from.isEmpty()) { call.reject("Choose a chat first"); return; }
        long since=call.getData().optLong("since",0);
        new Thread(()->{
            JSArray list=new JSArray();
            long until=call.getData().optLong("until",Long.MAX_VALUE);
            List<String> args=new ArrayList<>(from);
            args.add(String.valueOf(since));
            args.add(String.valueOf(until));
            String where="address IN ("+String.join(",",Collections.nCopies(from.size(),"?"))+") AND date>=? AND date<=?";
            try (Cursor c=getContext().getContentResolver().query(INBOX,new String[]{"_id","address","date","body"},where,args.toArray(new String[0]),"date DESC")) {
                while (c!=null && c.moveToNext()) {
                    JSObject o=new JSObject();
                    o.put("id",c.getLong(0)); o.put("from",c.getString(1)); o.put("at",c.getLong(2));
                    o.put("body",c.getString(3)==null ? "" : c.getString(3));
                    list.put(o);
                }
            } catch (Exception e) { call.reject("Could not read messages"); return; }
            JSObject out=new JSObject(); out.put("messages",list); call.resolve(out);
        }).start();
    }
}
