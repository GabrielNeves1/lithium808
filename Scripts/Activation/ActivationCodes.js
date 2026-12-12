/** HISE Activation Script v1.0.0

Copyright Christoph Hart @ 11/30/2022

This file is not part of the open source framework HISE
and must not be distributed without the consent of the copyright holder.
*/

/** This file contains all error codes, the text messages for each error code and a few helper tools. */
namespace LicenseErrorCodes
{
	const var OK = 0;
	const var NOT_ACTIVATED = 1;
	const var MACHINE_ID_INVALID = 2;
	const var EXPIRED = 3;
	const var ACTIVATION_ERROR = 4;
	const var SERVER_ERROR = 5;
	const var OTHER_ERROR = 6;
	const var KEY_FILE_INVALID = 7;
	const var INVALID_EMAIL = 8;
	const var INVALID_SERIAL = 9;
	const var KEY_FILE_EXPIRED = 10;
	const var NO_INTERNET_CONNECTION = 11;
	const var DUPLICATE_DEMO = 12;
	const var SHOW_DEMO_POPUP = 13;
	
	const var TEXT = [];
	
	/** These text messages will be displayed in case of an error or other activation event. They support markdown. */
	TEXT[OK] = "The license was successfully activated";
	TEXT[NOT_ACTIVATED] = "Please enter your email and serial to activate this plugin.";
	TEXT[MACHINE_ID_INVALID] = "**ERROR:** Machine ID invalid. Press OK to update";
	TEXT[KEY_FILE_INVALID] = "**ERROR:** The key file is not valid";
	TEXT[INVALID_EMAIL] = "The email you've entered is not valid.";
	TEXT[INVALID_SERIAL] = "The serial you've entered is not valid.  \n> A valid serial is formatted like `1234-1234-1234-1234`";
	TEXT[KEY_FILE_EXPIRED] = "The trial period has expired XX. If you want to keep using the product, please purchase the full version.";
	TEXT[NO_INTERNET_CONNECTION] = "There is no internet connection. Please make sure that you're online and click the refresh button in order to resend the last request.";
	TEXT[DUPLICATE_DEMO] = "This email is already registered to a full version of this product.  \n> Please use the serial key you've received after purchasing in order to activate this system (or use another email address to create another demo)";
	
	
	/** 
	This broadcaster will take care of sending messages related to 
	license activation events. 
		
	Whenever a event happens, it will send a message with an error code
	(always a constant value from `LicenseErrorCodes`) and an optional
	message that can be displayed to the user.
	*/
	const var broadcaster = Engine.createBroadcaster({
		"id": "License Broadcaster",
		"args": ["errorCode", "errorMessage"],
		"tags": ["license-handling"],
		"colour": -1
	});
}