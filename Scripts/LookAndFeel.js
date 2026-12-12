const var laf = Engine.createGlobalScriptLookAndFeel();

// ================== ComboBox ==================

laf.registerFunction("drawComboBox", function(g, obj)
{
    g.setColour(obj.bgColour);
    g.fillRoundedRectangle(obj.area, 5.0);

    g.setColour(Colours.withAlpha(obj.textColour, (obj.enabled && obj.active) ? 1.0 : 0.2));
    g.setFont("LEDLCD", fs(20.0));

    var a = obj.area;
    g.drawAlignedText(obj.text, [a[0] + 10, a[1], a[2] - 10, a[3]], "left");
});

// ================== Popup Menu ==================

laf.registerFunction("drawPopupMenuBackground", function(g, obj)
{
    g.fillAll(0xFF808080); // cinza escuro
    g.drawRect([0, 0, obj.width, obj.height], 1);
});

laf.registerFunction("getIdealPopupMenuItemSize", function(obj)
{
    return [200, 15];
});

laf.registerFunction("drawPopupMenuItem", function(g, obj)
{
    var a = obj.area;

    if (obj.isSeparator)
    {
        g.setColour(0xFF555555); // separador
        g.drawLine(a[0] + 10, a[1] + a[3] / 2, a[0] + a[2] - 10, a[1] + a[3] / 2, 1.0);
        return;
    }

    if (obj.isHighlighted)
    {
        g.setColour(0xFFB0B0B0); // hover
        g.fillRect(a);
    }

    g.setFont("MonaSans-Bold", fs(12.0));
    g.setColour(0xFF212121);
    g.drawAlignedText(obj.text, [a[0] + 20, a[1] + 2, a[2] - 26, a[3] - 4], "left");

    if (obj.isTicked)
    {
        g.setColour(0xFF212121);
        var radius = 3;
        var cx = a[0] + 8;
        var cy = a[1] + a[3] / 2;
        g.fillEllipse([cx - radius, cy - radius, radius * 2, radius * 2]);
    }
});

// ================== Popup Box Style ==================

Content.setValuePopupData(
{
    "fontName": "MonaSans-Bold",
    "fontSize": fs(13),
    "margin": 2,
    "borderSize": 0,
    "borderRadius": 5,
});
