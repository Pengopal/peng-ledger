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
            evaluate(scenario, "document.querySelectorAll('nav button')[1].click()");
            expectText(scenario, "Financial snapshot");
            evaluate(scenario, "document.querySelectorAll('nav button')[4].click()");
            expectText(scenario, "Privacy & data");
            evaluate(scenario, "document.querySelectorAll('nav button')[0].click()");
            expectText(scenario, "Highlights");
        }
    }
}
