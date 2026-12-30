package com.pengopal.ledger;

import android.graphics.Canvas;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.webkit.*;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;

/** Draws a report's own pages into a PDF. The page says how many there are. */
@CapacitorPlugin(name="Pdf")
public class Pdf extends Plugin {
    // A4: 794 x 1123 CSS pixels, 595 x 842 points.
    private static final int WIDTH=794, HEIGHT=1123;
    private WebView view;

    @PluginMethod public void make(PluginCall call) {
        String html=call.getString("html"), name=call.getString("name","report").replaceAll("[^\\p{L}\\p{N} _-]","").trim();
        if (html==null) { call.reject("Nothing to save"); return; }
        getActivity().runOnUiThread(()->{
            if (view!=null) { call.reject("A PDF is already being made"); return; }
            Handler clock=new Handler(Looper.getMainLooper());
            PdfDocument pdf=new PdfDocument();
            boolean[] ended={false};
            Runnable[] finish=new Runnable[1];
            finish[0]=()->{ ended[0]=true; clock.removeCallbacksAndMessages(null); pdf.close(); view.destroy(); view=null; };
            view=new WebView(getContext());
            float scale=getContext().getResources().getDisplayMetrics().density;
            int w=Math.round(WIDTH*scale), h=Math.round(HEIGHT*scale);
            view.setLayerType(View.LAYER_TYPE_SOFTWARE,null);
            view.setVerticalScrollBarEnabled(false);
            view.getSettings().setJavaScriptEnabled(true);
            view.getSettings().setBlockNetworkLoads(true);
            view.getSettings().setAllowFileAccess(false);
            view.getSettings().setAllowContentAccess(false);
            view.getSettings().setTextZoom(100);
            view.measure(View.MeasureSpec.makeMeasureSpec(w,View.MeasureSpec.EXACTLY),View.MeasureSpec.makeMeasureSpec(h,View.MeasureSpec.EXACTLY));
            view.layout(0,0,w,h);
            clock.postDelayed(()->{ if(!ended[0]){ finish[0].run(); call.reject("Could not make the PDF"); } },30000);
            view.setWebViewClient(new WebViewClient() {
                private boolean started=false;
                @Override public void onPageFinished(WebView v,String url) {
                    if (started || ended[0]) return;
                    started=true;
                    v.evaluateJavascript("paginate()",count->{
                        try { page(1,Integer.parseInt(count)); }
                        catch (NumberFormatException e) { finish[0].run(); call.reject("Could not make the PDF"); }
                    });
                }
                private void page(int n,int count) {
                    if (ended[0]) return;
                    if (n>count) { save(); return; }
                    view.evaluateJavascript("show("+n+")",x->clock.postDelayed(()->{
                        if (ended[0]) return;
                        PdfDocument.Page p=pdf.startPage(new PdfDocument.PageInfo.Builder(595,842,n).create());
                        Canvas c=p.getCanvas();
                        c.scale(595f/w,842f/h);
                        view.draw(c);
                        pdf.finishPage(p);
                        page(n+1,count);
                    },250));
                }
                private void save() {
                    File file=new File(getContext().getCacheDir(),(name.isEmpty()?"report":name)+".pdf");
                    try (OutputStream out=new FileOutputStream(file)) {
                        pdf.writeTo(out);
                        JSObject r=new JSObject(); r.put("uri",Uri.fromFile(file).toString());
                        call.resolve(r);
                    } catch (IOException e) { call.reject("Could not save the PDF"); }
                    finish[0].run();
                }
            });
            view.loadDataWithBaseURL(null,html,"text/html","utf-8",null);
        });
    }
}
