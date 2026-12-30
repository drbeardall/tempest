# Veyentra: heart rate and blood-pressure measurement methods

Updated December 30, 2026. This document extends the Astra implementation prompt. It distinguishes available logging from future sensor integrations; it is not a claim that Veyentra has clinically validated a camera or blood-pressure algorithm.

## What the application implements

The Health screen keeps local blood-pressure, glucose, fluid and pulse logs. The pulse log records the value, sample time, entry time, source name and method. It distinguishes a counted pulse, a monitor, a wearable and an estimate produced by another camera app. The web app permits entering the age of the sample. Neither platform captures a face video, connects to a heart-rate device automatically, or calculates blood pressure from pulse. There is no fabricated vital sign and no overall wellness percentage.

## Methods to support deliberately

| Method | Signal and potential use | Integration requirement |
|---|---|---|
| Validated upper-arm cuff | Cuff pressure and oscillometric or auscultatory measurement; BP and often pulse | Correct cuff size, validated model, time and posture; manual entry now; vendor-authorized Bluetooth or health-store import later |
| Wrist cuff | Device-specific cuff measurement | Positioning and device validation; retain exact model, not a generic “watch BP” label |
| ECG, chest strap or clinical monitor | Electrical cardiac activity and derived heart rate | Authorized device interface; keep electrical heart rate separate from optical pulse; no inferred rhythm diagnosis |
| Optical watch, ring or pulse oximeter | Contact photoplethysmography; pulse, and additional measurements only when supported by that device | User permission, sampling timestamp, data age, device and model provenance; disclose gaps and irregular-rhythm limitations |
| Finger-camera PPG | Changes in light intensity while a finger contacts the camera | Opt-in, signal quality, motion/pressure/light testing, thermal limits of flash, appropriate validation and intended use |
| Facial-video rPPG | Time-varying skin reflectance estimates pulse without contacting the camera | Explicit foreground consent, no identity recognition requirement, on-device processing where feasible, quality rejection and representative validation |
| Cuffless BP technologies | Device-specific optical, timing, tonometric or other signals; often calibrated estimates | Appropriate authorization, validation for the intended users and setting, calibration and drift checks; never derive BP from a generic pulse-to-pressure formula |
| Manual pulse count | User counts beats over an observed interval | Label as user counted; do not pretend it measures BP, ECG rhythm or oxygen saturation |

Facial recognition identifies a person. Facial-video rPPG analyzes changes over time to estimate a physiological signal. These are different functions. Veyentra does not need a biometric identity database for a pulse feature.

## Evidence checked for this update

- **Poh et al., Nature, 2026: Passive heart-rate monitoring during smartphone use in everyday life.** A specific facial-video research system was validated against reference measurements and has published results across skin-tone groups. The paper supports feasibility; it does not validate Veyentra, all cameras, all settings, or blood pressure. [PubMed record](https://pubmed.ncbi.nlm.nih.gov/42225933/), [paper](https://www.nature.com/articles/s41586-026-10507-6).
- **American Heart Association, December 11, 2025: Cuffless Devices for the Measurement of Blood Pressure.** The statement describes indirect methods, calibration dependencies, real-world validation gaps and device-specific considerations. Some devices have FDA clearance; clearance and intended-use validation still need to be examined for the exact product. [AHA summary](https://professional.heart.org/en/science-news/cuffless-devices-for-the-measurement-of-blood-pressure/top-things-to-know), [scientific statement](https://www.ahajournals.org/doi/10.1161/HYP.0000000000000254).
- **FDA, September 16, 2025: Do Not Use Unauthorized Devices for Measuring Blood Pressure.** Verify the exact device and software authorization rather than accepting an advertisement or an “AI powered” label. [FDA safety communication](https://www.fda.gov/medical-devices/safety-communications/do-not-use-unauthorized-devices-measuring-blood-pressure-fda-safety-communication).

No external model weights, SDK subscription, device license or clinical dataset was acquired during this implementation. A paper’s existence does not confer a commercial license to its code or data.

## Required future sensor record

Extend the measurement domain with explicit fields, using established units and standard platform interfaces where available:

- Measurement type, value, unit and sample interval.
- Sampled-at and received-at timestamps; actual source age.
- Device manufacturer, model, firmware and algorithm version when exposed.
- Method: ECG, optical contact PPG, remote PPG, arm cuff, wrist cuff, other validated method, or manually counted.
- Signal-quality status, rejection reason, motion/lighting condition and whether values were averaged.
- Calibration metadata and intended-use restrictions for a device that needs calibration.
- Authorization/validation reference for the exact feature, with review date; absence is unknown, never “approved.”
- User consent, data retention and deletion controls. Raw face video is not retained by default and is not sent to cloud AI.
- Population and context limits. Do not infer skin tone, disease, ethnicity or other sensitive attributes from a camera to fill in a profile.

## Acceptance criteria for any future camera module

1. Measurement starts only after an explicit user action and permission. It stops when the app is backgrounded, the user cancels, or the camera is interrupted.
2. Poor signal produces “Unable to obtain a reliable reading.” It does not fill gaps with a population average, a prior reading, or a plausible number.
3. Test the actual deployed algorithm on representative cameras, lighting, movement, skin tones and intended populations against an appropriate reference. Keep performance evidence and failure rates, not just average agreement.
4. Separate a pulse estimate from an ECG measurement, rhythm diagnosis, blood-pressure estimate and oxygen-saturation measurement. Accuracy in one does not establish accuracy in another.
5. Do not convert heart rate, face appearance, weather, age, height or body weight into a claimed BP measurement.
6. Do not suppress chest-pain, stroke, fainting, breathing or other emergency guidance because a camera or wearable value appears normal.
7. Treat stale, duplicate and out-of-order data correctly; preserve the original sample time and measurement method.
8. Any BP feature requires a device-specific regulatory and clinical review before release. The app must not describe a developer-generated algorithm as medically authorized.
9. Test permission denial, unsupported devices, thermal pressure, low battery, frame drops and offline conditions. Do not substitute demo readings.
10. Record hardware validation separately from automated tests. A simulator export does not prove camera, Bluetooth, compass or battery behavior on a physical phone.

## Practical path

The lowest-friction next integration is an authorized reading from an already validated device through a supported health-store or vendor interface. Camera pulse estimation can be investigated as a separate, quality-gated module. Camera-based BP should proceed only with a suitable authorized, validated product and an approved intended-use design; it is not a generic arithmetic extension of pulse detection.
