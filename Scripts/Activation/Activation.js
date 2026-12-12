/** HISE Activation Script v1.0.0

Copyright Christoph Hart @ 11/30/2022

This file is not part of the open source framework HISE
and must not be distributed without the consent of the copyright holder.
*/

namespace LicenseActivation
{
	
// This class will handle all unlocking logic.
const var ul = Engine.createLicenseUnlocker();

// The URL to the HISE license server
Server.setBaseURL("https://activate.hise.dev");

reg lastActivationObject;


function sendActivationSuccess()
{
	LicenseErrorCodes.broadcaster.sendSyncMessage([LicenseErrorCodes.OK, ""]);
}

/** This function will send an event over the license broadcaster system. */
function sendActivationEvent(event, customErrorMessage)
{
	if(isDefined(customErrorMessage))
		LicenseErrorCodes.broadcaster.sendAsyncMessage([event, customErrorMessage]);
	else
		LicenseErrorCodes.broadcaster.sendAsyncMessage([event, LicenseErrorCodes.TEXT[event]]);
}

function checkInternetConnection()
{
	if(!Server.isOnline())
	{
		sendActivationEvent(LicenseErrorCodes.NO_INTERNET_CONNECTION);
		return false;
	}
	
	return true;
}

inline function checkDemoTimeout()
{
	if(ul.canExpire())
	{
		// This must be set to match that value...
		Console.assertTrue(ActivationConfig.ALLOW_DEMO);
		
		if(Server.isOnline())
		{
			// At this point the unlocker is still locked so we need to
			// call the server to fetch a "secure" time value
			// This requires internet connection for every demo / subscription
			Server.callWithPOST("get_encoded_time",
			{	
				"product": ActivationConfig.PROJECT_INFO.ProjectName,
				"vendor": ActivationConfig.PROJECT_INFO.Company,
				"email": ul.getUserEmail(),
				"time": Engine.getSystemTime(true)
			}, function(status, response)
			{
				if(status == 200)
				{
					ActivationConfig.TRIAL_DAYS = ul.checkExpirationData(response);
					
					var m = "You have " + ActivationConfig.TRIAL_DAYS + " days remaining in your trial period. Click TRY DEMO to close this popup or enter the serial to unlock the full version";
					
					if(ActivationConfig.TRIAL_DAYS != 0)
						sendActivationEvent(LicenseErrorCodes.SHOW_DEMO_POPUP, m);
					else
						sendActivationEvent(LicenseErrorCodes.KEY_FILE_EXPIRED);
				}
				else
					sendActivationEvent(LicenseErrorCodes.KEY_FILE_EXPIRED, response);
					
			});
		}
		else
		{
			sendActivationEvent(LicenseErrorCodes.NO_INTERNET_CONNECTION, "This plugin requires an online connection during the demo period. After the plugin has been activated with a full license it can be used offline. Please connect to the internet to resume the trial period.");
		}
	}
}

/** This function needs to be called after the user has entered his credentials. */
inline function activate(userEmail, serial)
{
	if(userEmail.length == 0)
	{
		sendActivationEvent(LicenseErrorCodes.INVALID_EMAIL);
		return;
	}

	if(userEmail.length == 0)
	{
		sendActivationEvent(LicenseErrorCodes.INVALID_EMAIL);
		return;
	}

	local parameters = 
	{
		"product": ActivationConfig.PROJECT_INFO.ProjectName,
		"vendor": ActivationConfig.PROJECT_INFO.Company,
		"version": ActivationConfig.PROJECT_INFO.ProjectVersion,
		"email": userEmail,
		"serial": serial.length == 0 ? "DEMO" : serial,
		"machine_id": FileSystem.getSystemId(),
		"time_delta": 0,
		"date": Engine.getSystemTime(true),
		"os": Engine.getOS()
	};
	
	lastActivationObject = parameters;
	
	Console.print("POST Parameters: " + trace(parameters));
	
	Server.callWithPOST("redeem", parameters, function(status, obj)
	{
		Console.print("HTTP Response status code: " + status);
		Console.print("Response: " + trace(obj));

		if(status == 0 || status == 404)
			sendActivationEvent(LicenseErrorCodes.NO_INTERNET_CONNECTION);
		else if(status == 200)
		{
			if(ul.isValidKeyFile(obj) && ul.writeKeyFile(obj))
			{
				sendActivationEvent(LicenseErrorCodes.OK);				
			}
			else
			{
				if(ul.canExpire())
					checkDemoTimeout();
				else
					sendActivationEvent(LicenseErrorCodes.KEY_FILE_INVALID);	
			}
		}
		else if (status == 406)
		{
			sendActivationEvent(LicenseErrorCodes.DUPLICATE_DEMO);
		}
		else
			sendActivationEvent(LicenseErrorCodes.ACTIVATION_ERROR, "Activation Error:  \n> " + obj);
	});
};

/** This function will be called when there is a MACHINE_ID_INVALID event. 
	It will silently try to update the machine ID and rebuild the license key file
*/
inline function updateSystemId()
{
	// The user already has a license but with a wrong ID
	// this is most likely the case when a OS update changes
	// the system properties so the ID changes.
	local newObj = 
	{ 
	  "product": ActivationConfig.PROJECT_INFO.ProjectName,
	  "vendor": ActivationConfig.PROJECT_INFO.Company,
	  "version": ActivationConfig.PROJECT_INFO.ProjectVersion, 
	  "old_id": ul.getRegisteredMachineId(),
	  "new_id": FileSystem.getSystemId(),
	  "email":  ul.getUserEmail(),
	  "os": Engine.getOS()
	};
	
	// We'll call the license server with the update-license endpoint
	// with the old and new machine id. If a license with the old ID
	// could be found, then it will replace the old ID with the new one
	// and return a new license file
	// (there are some internal heuristics to catch abusive calls to this
	// function eg. when multiple systems try to renew the machine ID or
	// the update frequency of a single license is suspicious).
	Server.callWithPOST("update_license", newObj, function(status, obj)
	{
		Console.print("STATUS: " + trace(status));
		
		if(status == 0 || status == 404)
			sendActivationEvent(LicenseErrorCodes.NO_INTERNET_CONNECTION);
		else if(status == 200)
		{
			if(ul.writeKeyFile(obj))
			{
				LicenseErrorCodes.broadcaster.sendAsyncMessage([LicenseErrorCodes.OK, "The machine ID was updated"]);
				checkDemoTimeout();
			}
			else
				LicenseErrorCodes.broadcaster.sendAsyncMessage([LicenseErrorCodes.OTHER_ERROR, obj ]);
		}
		else
		{
			LicenseErrorCodes.broadcaster.sendAsyncMessage([LicenseErrorCodes.SERVER_ERROR, obj]);
		}
	});
};


inline function onInitCheck()
{
	if(!ActivationConfig.CURRENT_EMAIL.length)
		ActivationConfig.CURRENT_EMAIL = ul.getUserEmail();
		
	// Check if the license has an expiration date
	if(ul.canExpire())
	{
		checkDemoTimeout();
	}
	else if(ul.isUnlocked())
	{
		Console.print("Activation OK");
		
		// we want this to be sent out synchronously to hide the activation panel
		sendActivationSuccess();
	}
	else if(ul.keyFileExists())
	{
		if(ul.getRegisteredMachineId() != FileSystem.getSystemId())
		{
			// try to silently update the machine ID...
			updateSystemId();
		}
		else
		{
			// The key file exists, but couldn't be decrypted so 
			// we'll display a corrupt key file message.
			sendActivationEvent(LicenseErrorCodes.KEY_FILE_INVALID);
		}
	}
	else
	{
		// There is no license so we need to show the activation popup
		sendActivationEvent(LicenseErrorCodes.NOT_ACTIVATED);
	}
}

}
