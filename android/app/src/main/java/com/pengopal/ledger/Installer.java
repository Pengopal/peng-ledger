package com.pengopal.ledger;

import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.*;
import java.security.MessageDigest;
import java.util.Arrays;

@CapacitorPlugin(name="Installer")
public class Installer extends Plugin {
    @PluginMethod public void install(PluginCall call) {
        Context ctx=getContext();
        PackageManager pm=ctx.getPackageManager();
        if ((ctx.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE)!=0) {
            call.reject("Updates disabled on debug builds"); return;
        }
        if (Build.VERSION.SDK_INT>=26 && !pm.canRequestPackageInstalls()) {
            getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+ctx.getPackageName())));
            call.reject("Allow installs from Peng Ledger, then tap Update again."); return;
        }
        new Thread(()->{
            try {
                String version=call.getString("version","");
                if (!version.matches("[0-9]+[.][0-9]+[.][0-9]+")) throw new IOException();
                File file=new File(ctx.getCacheDir(),"update.apk");
                URL url=new URL("https://github.com/"+BuildConfig.REPOSITORY+"/releases/download/v"+version+"/Peng-Ledger-"+version+".apk");
                HttpURLConnection c=(HttpURLConnection)url.openConnection();
                c.setConnectTimeout(15000); c.setReadTimeout(30000);
                MessageDigest sha=MessageDigest.getInstance("SHA-256");
                try(InputStream in=c.getInputStream(); OutputStream out=new FileOutputStream(file)){
                    int size=c.getContentLength(),n,total=0,sent=0;
                    byte[] buf=new byte[32768];
                    while((n=in.read(buf))!=-1){
                        total+=n;
                        if(total>150000000) throw new IOException();
                        sha.update(buf,0,n); out.write(buf,0,n);
                        // About a hundred steps, or every 100 KB when the size is unknown.
                        if(total-sent>=(size>0?size/100:100000) || total==size){
                            sent=total;
                            JSObject event=new JSObject(); event.put("done",total); event.put("total",size);
                            notifyListeners("progress",event);
                        }
                    }
                } finally { c.disconnect(); }
                StringBuilder hash=new StringBuilder();
                for(byte b:sha.digest()) hash.append(String.format("%02x",b&255));
                if(!hash.toString().equals(call.getString("sha")))throw new IOException();
                PackageInfo old=pm.getPackageInfo(ctx.getPackageName(),PackageManager.GET_SIGNATURES);
                PackageInfo apk=pm.getPackageArchiveInfo(file.getPath(),PackageManager.GET_SIGNATURES);
                if(apk==null || !old.packageName.equals(apk.packageName) || !version.equals(apk.versionName)
                    || apk.versionCode<=old.versionCode || old.signatures==null || !Arrays.equals(old.signatures,apk.signatures)) throw new IOException();
                Uri uri=FileProvider.getUriForFile(ctx,ctx.getPackageName()+".fileprovider",file);
                getActivity().startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(uri,"application/vnd.android.package-archive").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                call.resolve();
            } catch(Exception e){call.reject("Could not download or verify the update. Please retry.");}
        }).start();
    }
}
