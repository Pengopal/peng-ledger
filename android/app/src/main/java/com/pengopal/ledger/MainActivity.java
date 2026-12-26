package com.pengopal.ledger;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle saved) {
        registerPlugin(Installer.class);
        super.onCreate(saved);
    }
}

