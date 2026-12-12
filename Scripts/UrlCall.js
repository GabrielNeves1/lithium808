//URLS
inline function onWebsiteControl(component, value)
{
	if (value)
	Engine.openWebsite("www.proaudioelements.com/index/");
};

Content.getComponent("Website").setControlCallback(onWebsiteControl);


inline function onManualControl(component, value)
{
	if (value)
	Engine.openWebsite("www.proaudioelements.com/manual");
};

Content.getComponent("Manual").setControlCallback(onManualControl);

inline function onInstagramControl(component, value)
{
	if (value)
	Engine.openWebsite("www.instagram.com/proaudioelements");
};

Content.getComponent("Instagram").setControlCallback(onInstagramControl);

inline function onYoutubeControl(component, value)
{
	if (value)
	Engine.openWebsite("https://www.youtube.com/@ProAudioElements");
};

Content.getComponent("Youtube").setControlCallback(onYoutubeControl);

inline function onFacebookControl(component, value)
{
	if (value)
	Engine.openWebsite("www.facebook.com/proaudioelements");
};

Content.getComponent("Facebook").setControlCallback(onFacebookControl);

inline function onTwitterControl(component, value)
{
	if (value)
	Engine.openWebsite("www.x.com/ProAudioElmnts");
};

Content.getComponent("Twitter").setControlCallback(onTwitterControl);