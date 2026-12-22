// Language detection: text and settings in, verdict out. Knows nothing about the bot.
export {
    createDetector,
    type IDetectionSettings,
    type IDetectorDeps,
    type IVerdict,
} from "./detector";
export { loadWords } from "./dictionary";
