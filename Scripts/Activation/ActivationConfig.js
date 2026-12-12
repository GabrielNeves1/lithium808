/** HISE Activation Script v1.0.0

Copyright Christoph Hart @ 11/30/2022

This file is not part of the open source framework HISE
and must not be distributed without the consent of the copyright holder.
*/

namespace ActivationConfig
{
	// This string will be used to turn a panel into the activation popup.
	// (You can change it if you want, but it will create this panel)
	const var ACTIVATION_PANEL_ID = "ActivationPanel";

	// Define this so that the activation popup can be centered and the semitransparent overlay
	// can fill the entire UI
	const var UI_WIDTH = 400;
	const var UI_HEIGHT = 722;

	// Set this to false if your product doesn't support demo versions
	const var ALLOW_DEMO = false;
	
	reg CURRENT_EMAIL = "";
	reg CURRENT_SERIAL = "";
	
	reg TRIAL_DAYS = 0;
	
	const var PROJECT_INFO = Engine.getProjectInfo();
	
	/** Here you can adjust some of the activation panel properties. */
	const var PANEL_JSON = {
	    "x": 249,
	    "y": 191,
	    "width": 400,
	    "height": 320,
	    "visible": false,
	    "bgColour": 0xFF2C2C2C,
	    "itemColour": 0x22FFFFFF,
	    "textColour": 0xFFEEEEEE,
	    "text": ("Activate " + Engine.getProjectInfo().ProjectName).toUpperCase()
	};
	
	/** Here you can adjust the markdown style data for the messages. */
	const var MARKDOWN_STYLE = {
	  "Font": "MonaSans-Bold",
	  "BoldFont": "MonaSans-Bold",
	  "FontSize": 12.0,
	  "bgColour": 0,
	  "codeBgColour": 0,
	  "linkBgColour": 0,
	  "textColour": 0xFFCCCCCC,
	  "codeColour": 0xFFAAAAEE,
	  "linkColour": 0xFF6666EE,
	  "tableHeaderBgColour": 0,
	  "tableLineColour": 0,
	  "tableBgColour": 0,
	  "headlineColour": Colours.cadetblue,
	  "UseSpecialBoldFont": false
	};
	
	const var LABEL_FONT = "MonaSans-Bold";
	
	
	/** This function checks whether the project is setup correctly. 
	
		Feel free to delete this function before compiling your final product
		(but it won't do anything anyways).
	*/
	inline function checkPreprocessorSettings()
	{
		if(Engine.isHISE())
		{
			local def = Engine.getExtraDefinitionsInBackend();
	
			// You need to define both of these as preprocessor definitions
			// in the project settings to 1
			Console.assertEqual(def.USE_COPY_PROTECTION, 1);
			Console.assertEqual(def.USE_SCRIPT_COPY_PROTECTION, 1);
			
			// We want to deactivate the default HISE overlay in order
			// to handle the activation process on the scripting layer.
			Console.assertEqual(def.HISE_DEACTIVATE_OVERLAY, 1);
			
			local f = FileSystem.getFolder(FileSystem.AudioFiles).getParentDirectory().getChildFile("RSA.xml");
			
			// If this throws an error, there is no RSA.xml key file in your project.
			// (Create a RSA file using Tools -> Create RSA Key Pair, then save it to the project folder)
			Console.assertTrue(f.isFile());
			
			local obj = f.loadFromXmlFile();
			
			// If this throws an error the RSA xml file is corrupt
			Console.assertIsDefined(obj.PublicKey);
			Console.assertIsDefined(obj.PrivateKey);
		}
	}
	
	checkPreprocessorSettings();
}