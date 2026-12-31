package com.pengopal.ledger;

import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.TimeUnit;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class LedgerTest {
    private String evaluate(ActivityScenario<MainActivity> scenario, String js) throws Exception {
        ArrayBlockingQueue<String> result = new ArrayBlockingQueue<>(1);
        scenario.onActivity(activity ->
            activity.getBridge().getWebView().evaluateJavascript(js, result::offer));
        return result.poll(10, TimeUnit.SECONDS);
    }

    private void expectText(ActivityScenario<MainActivity> scenario, String text) throws Exception {
        for (int i = 0; i < 80; i++) {
            if ("true".equals(evaluate(scenario, "document.body?.innerText.includes('" + text + "')")))
                return;
            Thread.sleep(250);
        }
        fail("Missing screen text: " + text);
    }

    @Test public void navigatePortfolioAndSettings() throws Exception {
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            expectText(scenario, "Net worth");
            evaluate(scenario, "document.querySelector('header .quick-add').click()");
            expectText(scenario, "Account or asset");
            evaluate(scenario, "document.querySelector('article .add-account').click()");
            expectText(scenario, "Checking account");
            evaluate(scenario, "document.querySelector('article section button').click()");
            expectText(scenario, "Valid from");
            evaluate(scenario, "document.querySelector('article .choice').click()");
            expectText(scenario, "Pakistani Rupee");
            evaluate(scenario, "document.querySelector('dialog').close(); document.querySelector('.top button:last-child').click()");
            evaluate(scenario, "document.querySelector('nav button:last-child').click()");
            expectText(scenario, "Fix payment details");
            evaluate(scenario, "document.querySelectorAll('nav button')[2].click()");
            expectText(scenario, "See where your money goes");
            evaluate(scenario, "document.querySelector('header .avatar').click()");
            expectText(scenario, "Import from Sumio");
            evaluate(scenario, "document.querySelector('main > h2 + section button').click()");
            expectText(scenario, "Sumio JSON");
            evaluate(scenario, "(()=>{const input=document.querySelector('article input[type=file]');" +
                "const data={sumio:{exportVersion:1},app:{currency:'EUR'},data:{items:[" +
                "{id:8,description:'Demo wallet',categoryId:'cash',money:{45:'EUR'},impact:'positive',quantity:45,created:'2025-05-02'}]}};" +
                "const transfer=new DataTransfer();transfer.items.add(new File([JSON.stringify(data)],'sample.json'));" +
                "input.files=transfer.files;input.dispatchEvent(new Event('change',{bubbles:true}))})()");
            expectText(scenario, "Review Sumio import");
            expectText(scenario, "Demo wallet");
            evaluate(scenario, "document.querySelector('.top button:last-child').click()");
            evaluate(scenario, "document.querySelectorAll('nav button')[0].click()");
            expectText(scenario, "Favorites");
        }
    }
}
