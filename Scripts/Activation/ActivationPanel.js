/** HISE Activation Script v1.0.0

Copyright Christoph Hart @ 11/30/2022

This file is not part of the open source framework HISE
and must not be distributed without the consent of the copyright holder.
*/



/** The UI classes for the activation logic. 

	Just call ActivationPanel.make("somePanelID") in order to create a 
	popup panel with user input boxes for activation.
*/
namespace ActivationPanel
{
	
const var buttonLAF = Content.createLocalLookAndFeel();

const var ActivationBlurPanel = Content.addPanel("ActivationBlurPanel", 0, 0);

ActivationBlurPanel.set("width", ActivationConfig.UI_WIDTH);
ActivationBlurPanel.set("height", ActivationConfig.UI_HEIGHT);

ActivationBlurPanel.setPaintRoutine(function(g)
{
	g.setColour(0xCC111111);
	g.fillRect(this.getLocalBounds(0));
});

LicenseErrorCodes.broadcaster.addListener(ActivationBlurPanel, "update background", function(state, errorMessage)
{
	this.set("visible", state != LicenseErrorCodes.OK);
});

buttonLAF.registerFunction("drawToggleButton", function(g, obj)
{
	g.setColour(Colours.withAlpha(ActivationConfig.MARKDOWN_STYLE.textColour, obj.enabled && obj.over ? 0.2 : 0.05));
	g.fillRoundedRectangle(obj.area, 2);
	g.setColour(Colours.withAlpha(ActivationConfig.MARKDOWN_STYLE.textColour, obj.enabled ? 0.8 : 0.2));
	g.setFont(ActivationConfig.MARKDOWN_STYLE.BoldFont, ActivationConfig.MARKDOWN_STYLE.FontSize);
	g.drawAlignedText(obj.text, obj.area, "centred");
});

const var pasteLAF = Content.createLocalLookAndFeel();

pasteLAF.registerFunction("drawToggleButton", function(g, obj)
{
	var alpha = 0.4;
	
	if(obj.over)
		alpha += 0.1;
		
	if(obj.down)
		alpha += 0.2;
		
	g.setColour(Colours.withAlpha(Colours.white, alpha));
	
	var isRefresh = obj.text == "REFRESH";
	
	var p = isRefresh ? ActivationAssets.refresh_p : ActivationAssets.paste_p;
	
	g.fillPath(p, obj.area);
});



function validateInput(text, isSerial)
{
	if(!isSerial)
	{
		if(!Server.isEmailAddress(text))
		{
			LicenseActivation.sendActivationEvent(LicenseErrorCodes.INVALID_EMAIL);
			ActivationConfig.CURRENT_EMAIL = "";
			return false;
		}
	}
	else
	{
		var s = text.trim();
	

		var lengthMatches = s.length == (16 + 3) || s.length == 0;
						 			  
		if(!lengthMatches)
		{
			ActivationConfig.CURRENT_SERIAL = "INVALID";
			LicenseActivation.sendActivationEvent(LicenseErrorCodes.INVALID_SERIAL);
			return false;
		}
	}
	
	
	
	
	
	if(isSerial)
		ActivationConfig.CURRENT_SERIAL = text.trim();
	else
		ActivationConfig.CURRENT_EMAIL = text;
	
	if(ActivationConfig.CURRENT_EMAIL.length || LicenseActivation.ul.getUserEmail().length)
	{
		
		if(ActivationConfig.CURRENT_SERIAL.length)
			LicenseActivation.sendActivationEvent(LicenseErrorCodes.NOT_ACTIVATED, "Please click on 'Activate' in order to register this system with the serial key");
		else
			LicenseActivation.sendActivationEvent(LicenseErrorCodes.NOT_ACTIVATED, "Please enter your serial number or click the 'Try Demo' button to demo " + Engine.getProjectInfo().ProjectName + " for 14 days.");
	}
	else
		LicenseActivation.sendActivationEvent(LicenseErrorCodes.NOT_ACTIVATED);
	
	return true;
}



inline function onLabelInput(component, value)
{
	validateInput(value, component.get("id").contains("Serial"));
	checkButtons();
}

inline function onRefreshButton(component, value)
{
	if(value)
	{
		if(LicenseActivation.ul.canExpire())
		{
			LicenseActivation.checkDemoTimeout();
		}
		else
		{
			Server.resendLastCall();
		}
	}
}

inline function onOfflineButton(component, value)
{
	if(value)
	{
		LicenseActivation.sendActivationEvent(LicenseErrorCodes.NO_INTERNET_CONNECTION, "Please go to https://activate.hise.dev/offline/ and upload this file, then follow the instructions on the website in order to activate this computer without an internet connection.");
		
		if(isDefined(LicenseActivation.lastActivationObject))
		{
			local f = FileSystem.getFolder(FileSystem.Desktop).getChildFile("OfflineActivationData.json");
			
			f.writeObject(LicenseActivation.lastActivationObject);
			
			f.show();
		}
	}
}

inline function onPasteButton(component, value)
{
	local isEmail = component.get("id") == "EmailPasteButton";
	
	local l = Content.getComponent(isEmail ? "ActivationEmail" : "ActivationSerial");
	
	if(l.get("enabled"))
	{
		l.setValue(Engine.getClipboardContent());
		l.changed();
	}
};

Server.setTimeoutMessageString("Server Timeout. If you keep getting this error, please use the offline authorisation option");

inline function onButton(component, value)
{
	if(component.get("id") == "ActivateDemo" && ActivationConfig.TRIAL_DAYS > 0)
	{
		LicenseActivation.sendActivationSuccess();
		return;
	}
	
	LicenseActivation.activate(ActivationConfig.CURRENT_EMAIL, ActivationConfig.CURRENT_SERIAL);

	// custom start -- comment below to not have popup appear when entering serial
	/*if(value && ActivationConfig.CURRENT_EMAIL.length && ActivationConfig.CURRENT_SERIAL != "INVALID")
	{
		local title = !ActivationConfig.CURRENT_SERIAL.length ? "Activate DEMO version" : "Activate license";
		local message = !ActivationConfig.CURRENT_SERIAL.length ? "Do you want to activate a trial version with this credentials?" :
										  		"Do you want to activate the license with this serial key?";

		message += "  \n> **Email:** `" + ActivationConfig.CURRENT_EMAIL + "`";
		
		if(ActivationConfig.CURRENT_SERIAL.length)
		{
			message += "  **Serial:** `" + ActivationConfig.CURRENT_SERIAL + "`";
			message += "  \nPlease verify that the email address is correct before proceeding.";
		}
		    
		Engine.showYesNoWindow(title, message, function(ok)
		{
			if(ok)
			{
				LicenseActivation.activate(ActivationConfig.CURRENT_EMAIL, ActivationConfig.CURRENT_SERIAL);
			}
		});
	}
	*/
	// custom stop
}

inline function make(name)
{
	local p = Content.addPanel(name, 0, 0);
	
	Content.setPropertiesFromJSON(name, ActivationConfig.PANEL_JSON);
	
	p.data.errorMarkdown = Content.createMarkdownRenderer();
	p.data.errorMarkdown.setStyleData(ActivationConfig.MARKDOWN_STYLE);
	p.data.errorMarkdown.setTextBounds([35, 70, p.get("width") - 35*2, 150]);
	
	p.set("parentComponent", "ActivationBlurPanel");
	
	p.set("x", (ActivationConfig.UI_WIDTH - p.get("width")) / 2);
	p.set("y", (ActivationConfig.UI_HEIGHT - p.get("height")) / 2);
	
	LicenseErrorCodes.broadcaster.addListener("", "show OK message", function(status, message)
	{
		if(status == LicenseErrorCodes.OK && message.length > 0)
		{
			Engine.showMessage(message);
		}
	});
	
	LicenseErrorCodes.broadcaster.addListener(p, "update error", function(state, errorMessage)
	{
		this.set("visible", state != LicenseErrorCodes.OK);

		if(state != 0)
		{
			this.data.errorMarkdown.setText(errorMessage);
			this.repaint();
		}
	});
	
	local BUTTON_Y = p.get("height") - 45;
	
	p.setPaintRoutine(function [BUTTON_Y](g)
	{
		var area = this.getLocalBounds(10);

		g.drawDropShadow(area, 0x88000000, 10);
		
		g.setGradientFill([0xFF1f1f1f, 0.0, 0.0, 0xFF181818, 0.0, this.get("height"), false]);
		g.fillRect(area);
		
		g.setColour(0xFF313234);
		
		g.fillRoundedRectangle([38, 183, 340, 24], 2);
		g.fillRoundedRectangle([38, 223, 340, 24], 2);
		
		g.setColour(ActivationConfig.MARKDOWN_STYLE.textColour);
		
		g.setFontWithSpacing("Oxygen Bold", 20.0, 0.03);
		
		g.drawAlignedText(this.get("text"), this.getLocalBounds(38), "topLeft");
		
		g.drawMarkdownText(this.data.errorMarkdown);
		
		g.setColour(ActivationConfig.MARKDOWN_STYLE.textColour);
		g.setFont(ActivationConfig.MARKDOWN_STYLE.Font, ActivationConfig.MARKDOWN_STYLE.FontSize);
		
		g.drawAlignedText("Email", [38, 183, 45, 24], "right");
		g.drawAlignedText("Serial", [35, 223, 45, 24], "right");
	});
	
	local labels = [ Content.addLabel("ActivationEmail", 100, 182),
					 Content.addLabel("ActivationSerial", 100, 222)];
	
	LicenseErrorCodes.broadcaster.addListener(labels[0], "disable email after trial period", function(status, message)
	{
		var prefilled = status == LicenseErrorCodes.SHOW_DEMO_POPUP || LicenseActivation.ul.getUserEmail().length;

		this.set("enabled", !prefilled);
		
		if(status == LicenseErrorCodes.SHOW_DEMO_POPUP || status == LicenseErrorCodes.NO_INTERNET_CONNECTION)
		{
			var email = LicenseActivation.ul.getUserEmail();

			if(email.length)
				this.set("text", email);
		}
			
	});
	
	
	
	local buttons = [ Content.addButton("SendActivation", 38, 260),
					  Content.addButton("ActivateDemo", 250, 260) ];
	
	
	LicenseErrorCodes.broadcaster.addListener(buttons[1], "disable try button when trial is expired", function(status, message)
	{
		if(status == LicenseErrorCodes.SHOW_DEMO_POPUP)
		{
			this.set("enabled", ActivationConfig.TRIAL_DAYS > 0);
		}
	});
	
	local pasteButtons = [Content.addButton("EmailPasteButton", 350, 185),
						  Content.addButton("SerialPasteButton", 350, 225)];
	
	
	LicenseErrorCodes.broadcaster.addListener(buttons, "disable buttons when no internet", function(status, message)
	{
		if(status == LicenseErrorCodes.NO_INTERNET_CONNECTION)
		{
			for(b in this)
				b.set("enabled", false);
		}
		else if (status == LicenseErrorCodes.NOT_ACTIVATED)
		{
			checkButtons();
		}
	});
	
	
	local refreshButton = Content.addButton("ActivationRefreshButton", 177, 60);
	local offlineButton = Content.addButton("ActivationOfflineButton", 130, 60);
	
	local nib = [refreshButton, offlineButton];
	
	LicenseErrorCodes.broadcaster.addComponentPropertyListener([refreshButton, offlineButton], "visible", "hide refresh button", function(index, status, message)
	{
		return status == LicenseErrorCodes.NO_INTERNET_CONNECTION;
	});
	
	offlineButton.set("x", p.get("width") - 200);
	offlineButton.set("height", 19);
	offlineButton.set("saveInPreset", false);
	offlineButton.set("isMomentary", true);
	offlineButton.set("parentComponent", "ActivationPanel");
	offlineButton.set("text", "OFFLINE");
	offlineButton.setLocalLookAndFeel(buttonLAF);
	offlineButton.setControlCallback(onOfflineButton);
	
	refreshButton.set("x", p.get("width") - 60);
	refreshButton.set("width", 19);
	refreshButton.set("height", 19);
	refreshButton.set("saveInPreset", false);
	refreshButton.set("isMomentary", true);
	refreshButton.set("parentComponent", "ActivationPanel");
	refreshButton.set("text", "REFRESH");
	refreshButton.setLocalLookAndFeel(pasteLAF);
	refreshButton.setControlCallback(onRefreshButton);
	
	for(pb in pasteButtons)
	{
		pb.set("width", 19);
		pb.set("height", 19);
		pb.set("saveInPreset", false);
		pb.set("isMomentary", true);
		pb.set("parentComponent", "ActivationPanel");
		pb.setLocalLookAndFeel(pasteLAF);
		pb.setControlCallback(onPasteButton);
		
	}
	
	for(b in buttons)
	{
		b.set("width", 112);
		b.set("height", 19);
		b.set("isMomentary", true);
		b.set("saveInPreset", false);
		b.set("parentComponent", "ActivationPanel");
		b.set("enabled", false);
		b.setControlCallback(onButton);
		b.setLocalLookAndFeel(buttonLAF);
	}
	
	for(l in labels)
	{
		l.set("fontName", ActivationConfig.LABEL_FONT);
		l.set("bgColour", 0);
		l.set("parentComponent", "ActivationPanel");
		l.set("editable", true);
		l.set("enabled", true);
		l.set("fontSize", ActivationConfig.MARKDOWN_STYLE.FontSize);
		l.set("saveInPreset", false);
		l.set("width", p.get("width") - 160);
		l.set("alignment", "left");
		l.set("text", "");
		l.setControlCallback(onLabelInput);
	}
}

make(ActivationConfig.ACTIVATION_PANEL_ID);

const var ActivationButtons = [Content.getComponent("SendActivation"),
                               Content.getComponent("ActivateDemo")];


inline function checkButtons()
{
	ActivationButtons[0].set("enabled", ActivationConfig.CURRENT_EMAIL.length && 
	                                    ActivationConfig.CURRENT_SERIAL.length != 0 && 
	                                    ActivationConfig.CURRENT_SERIAL != "INVALID");
	ActivationButtons[1].set("enabled", ActivationConfig.CURRENT_EMAIL.length && 
	                                    ActivationConfig.CURRENT_SERIAL.length == 0);
	
	ActivationButtons[1].set("visible", ActivationConfig.ALLOW_DEMO);
}

checkButtons();

}

