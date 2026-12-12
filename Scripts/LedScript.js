// ========== LED ANIMATION ==========
// This is mapped to the Master Gain module, but it could just as easily
// be repurposed to map any other function (modulation, MIDI event, etc.)

//Timer
const var t = Engine.createTimerObject();

const var PnlAnimation = Content.getComponent("PnlAnimation");
const var GainMaster = Synth.getEffect("MasterGain");
const var FilmstripKnb = Content.getComponent("FilmstripKnb");

const DECAY_RATE = 0.20; // Decay Rate
const SMOOTHING_FACTOR = 1 - 0.75; // Fixed smoothing value
const HYSTERESIS_THRESHOLD = 0.0; // Fixed hysteresis value
const SPEED = 15.0;

// Current Values
reg curLevelL = 0.0;
reg curLevelR = 0.0;
reg smoothedLevelL = 0.0;
reg smoothedLevelR = 0.0;

// Last GUI values for hysteresis
var lastGuiValueL = 0.0;
var lastGuiValueR = 0.0;

// Define two colors for interpolation
const lowColor = PnlAnimation.get("itemColour");
const highColor = PnlAnimation.get("itemColour2");

inline function interpolateColor(low, high, factor) {
    local factor = Math.range(factor, 0.0, 1.0);
    return Colours.mix(low, high, factor);
}

// Cubic interpolation function
inline function cubicInterpolation(start, end, factor) {
    local factor = Math.range(factor, 0.0, 1.0);
    return start + (end - start) * (factor * factor * (3 - 2 * factor));
}

// Panel Animation (Ellipse with dynamic color interpolation)
PnlAnimation.setPaintRoutine(function(g) {
    var a = this.getLocalBounds(0);
    var normalizedGain = Math.range(smoothedLevelR, 0.0, 1.0);
    var currentColor = interpolateColor(lowColor, highColor, normalizedGain);

    // LED Effect: Outer gradient shadow for LED glow effect
    g.setGradientFill([Colours.withAlpha(Colours.white, 0.5), a[2] / 2, a[3] / 2,
                       Colours.withAlpha(Colours.black, 0.2), a[0] + a[2] * 0.375, a[1] + a[3] * 0.375, true]);
    g.fillEllipse([a[0] + a[2] * 0.05, a[1] + a[3] * 0.05, a[2] * 0.9, a[3] * 0.9]);

    // Inner LED glow
    g.setGradientFill([Colours.withAlpha(currentColor, 1.0), a[2] / 2, a[1],
                       Colours.withAlpha(currentColor, 0.4), a[2] / 2, a[3]]);
    g.fillEllipse([a[0] + a[2] * 0.125, a[1] + a[3] * 0.125, a[2] * 0.75, a[3] * 0.75]);

    // Center highlight
    g.setGradientFill([Colours.withAlpha(Colours.white, 0.4), a[2] / 2, a[1],
                       Colours.withAlpha(Colours.white, 0.1), a[2] / 2, a[3]]);
    g.drawEllipse([a[0] + a[2] * 0.125, a[1] + a[3] * 0.125, a[2] * 0.75, a[3] * 0.75], 2.0);
});

t.setTimerCallback(function() {
    var GainLeft = GainMaster.getCurrentLevel(1);  
    var GainRight = GainMaster.getCurrentLevel(0);

    var peakLevelL = GainLeft;  
    var peakLevelR = GainRight;

    if (peakLevelL > curLevelL) {
        curLevelL = peakLevelL;
    } else {
        curLevelL *= DECAY_RATE;
    }
    
    if (peakLevelR > curLevelR) {
        curLevelR = peakLevelR;
    } else {
        curLevelR *= DECAY_RATE;
    }

    // Apply cubic interpolation smoothing
    smoothedLevelL = cubicInterpolation(smoothedLevelL, curLevelL, SMOOTHING_FACTOR);
    smoothedLevelR = cubicInterpolation(smoothedLevelR, curLevelR, SMOOTHING_FACTOR);

    // Map the smoothed gain level to frame value for the Filmstrip
    var frame = Math.round(Math.range(smoothedLevelR, 0.0, 1.0) * 5); // Map to 100 frames (adjust as needed)

    // Update the Filmstrip's frame based on the gain level
    FilmstripKnb.setValue(frame);

    // Repaint the panel
    PnlAnimation.repaint(); 
});

// Set the timer
t.startTimer(SPEED);
