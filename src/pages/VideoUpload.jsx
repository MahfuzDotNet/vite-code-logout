import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  FileVideo,
  FileText,
  Subtitles,
  Download,
  Info,
  Languages,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { SERVER_URL } from "../lib/api";

const ACCEPTED_FORMATS = ["mp4", "mkv", "avi", "mov", "webm"];
const MAX_FILE_SIZE_MB = 300;
const SUPPORTED_SUB_LANGS = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "zh", label: "Chinese" },
  { code: "hi", label: "Hindi" },
  { code: "de", label: "German" },
  { code: "ar", label: "Arabic" }
];

export default function VideoUpload() {
  const { t } = useTranslation();
  const [videoFile, setVideoFile] = useState(null);
  const [taskType, setTaskType] = useState("transcription");
  const [translateOutput, setTranslateOutput] = useState(true);
  const [subtitleLang, setSubtitleLang] = useState("en");
  const [status, setStatus] = useState(null);
  const [resultText, setResultText] = useState("");

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const ext = file.name.split(".").pop().toLowerCase();
    const tooLarge = file.size > MAX_FILE_SIZE_MB * 1024 * 1024;
    const invalid = !ACCEPTED_FORMATS.includes(ext);

    if (tooLarge) {
      setStatus("file_too_large");
      setVideoFile(null);
      return;
    }

    if (invalid) {
      setStatus("invalid_format");
      setVideoFile(null);
      return;
    }

    setVideoFile(file);
    setStatus(null);
    setResultText("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!videoFile) return;
    setStatus("processing");

    const formData = new FormData();
    formData.append("file", videoFile);
    formData.append("task_type", taskType);
    
    if (taskType === "subtitles") {
      formData.append("language", subtitleLang);
    } else {
      formData.append("language", translateOutput ? "en" : "auto");
    }

    try {
      const res = await fetch(`${SERVER_URL}/api/video-task`, {
        method: "POST",
        body: formData,
      });

      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        throw new Error("Server returned HTML instead of JSON");
      }

      const data = await res.json();

      if (res.ok) {
        let result = "";
        if (taskType === "transcription") {
          result = data?.transcript || data?.result || t("Task completed successfully.");
          setResultText(result);
        } else {
          result = data?.subtitles || data?.result || t("Subtitles generated successfully.");
          setResultText(result);
        }
        
        // Auto-save to history
        const history = JSON.parse(localStorage.getItem("transcriptHistory") || "[]");
        const newEntry = {
          id: Date.now(),
          label: videoFile?.name || t("Untitled Video Transcription"),
          date: new Date().toLocaleString(),
          preview: result,
          fullText: result
        };
        localStorage.setItem("transcriptHistory", JSON.stringify([newEntry, ...history]));
        
        setStatus("success");
      } else {
        console.error("Server error:", data);
        setStatus("error");
      }
    } catch (err) {
      console.error("Fetch failed:", err);
      setStatus("error");
    }
  };

  const handleDownload = () => {
    const blob = new Blob([resultText], { type: "text/plain" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${taskType}_result.txt`;
    link.click();
  };

  return (
    <motion.div
      className="max-w-4xl mx-auto px-6 py-16 text-white"
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <div className="space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-4xl font-extrabold">{t("video_upload.title")}</h1>
          <p className="text-zinc-400 text-sm">
            {t("video_upload.subtitle")}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="grid gap-6 bg-zinc-900 p-6 rounded-xl border border-zinc-800 shadow-lg">
          <label className="flex items-center gap-3 p-4 border border-zinc-700 rounded-lg bg-zinc-800 cursor-pointer hover:bg-zinc-700">
            <FileVideo className="w-5 h-5 text-teal-400" />
            <span>{videoFile ? videoFile.name : t("video_upload.choose_file")}</span>
            <input type="file" accept="video/*" onChange={handleFileChange} className="hidden" />
          </label>

          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => setTaskType("transcription")}
              className={`flex-1 px-4 py-2 rounded-lg border ${
                taskType === "transcription"
                  ? "bg-teal-600 border-teal-500"
                  : "bg-zinc-800 border-zinc-700"
              }`}
            >
              <FileText className="w-4 h-4 inline-block mr-1" /> {t("video_upload.transcription")}
            </button>
            <button
              type="button"
              onClick={() => setTaskType("subtitles")}
              className={`flex-1 px-4 py-2 rounded-lg border ${
                taskType === "subtitles"
                  ? "bg-teal-600 border-teal-500"
                  : "bg-zinc-800 border-zinc-700"
              }`}
            >
              <Subtitles className="w-4 h-4 inline-block mr-1" /> {t("video_upload.subtitles")}
            </button>
          </div>

          {taskType === "transcription" && (
            <label className="flex items-center gap-3 text-sm text-zinc-300 px-2 cursor-pointer">
              <input
                type="checkbox"
                checked={translateOutput}
                onChange={() => setTranslateOutput(!translateOutput)}
                className="w-2.5 h-2.5 accent-teal-500 rounded border-zinc-700 bg-zinc-800 transition-all cursor-pointer"
                style={{ width: '10px', height: '10px' }}
              />
              {t("video_upload.translate")}
            </label>
          )}

          {taskType === "subtitles" && (
            <div className="flex flex-col gap-2">
              <label className="text-sm text-zinc-300">
                {t("video_upload.choose_subtitle_language")}
              </label>
              <select
                value={subtitleLang}
                onChange={(e) => setSubtitleLang(e.target.value)}
                className="bg-zinc-800 text-white border border-zinc-700 rounded px-3 py-2 text-sm"
              >
                {SUPPORTED_SUB_LANGS.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="submit"
            className="bg-teal-600 hover:bg-teal-700 text-white py-2 px-6 rounded-lg flex items-center justify-center gap-2"
            disabled={!videoFile || status === "processing"}
          >
            <Upload className="w-4 h-4" />
            {status === "processing" ? t("video_upload.processing") : t("video_upload.submit")}
          </button>

          {status === "success" && (
            <div className="space-y-3">
              <p className="text-green-400">✅ {t("video_upload.success")}</p>
              {resultText && (
                <div className="bg-zinc-800 p-4 rounded border border-zinc-700">
                  <pre className="text-sm text-zinc-200 whitespace-pre-wrap">{resultText}</pre>
                  <button
                    onClick={handleDownload}
                    className="mt-3 text-sm text-teal-400 flex items-center gap-2 hover:underline"
                  >
                    <Download className="w-4 h-4" /> {t("video_upload.download")}
                  </button>
                </div>
              )}
            </div>
          )}

          {status === "error" && (
            <p className="text-red-400">❌ {t("video_upload.error")}</p>
          )}

          {status === "file_too_large" && (
            <p className="text-red-400">
              ⚠️ {t("video_upload.file_too_large")} {MAX_FILE_SIZE_MB}MB.
            </p>
          )}

          {status === "invalid_format" && (
            <p className="text-red-400">
              ⚠️ {t("video_upload.invalid_format")}{" "}
              {ACCEPTED_FORMATS.join(", ").toUpperCase()}
            </p>
          )}
        </form>

        <div className="text-sm text-zinc-400 bg-zinc-800 border border-zinc-700 rounded-lg p-4 space-y-2">
          <p>
            <Info className="inline-block w-4 h-4 text-blue-400 mr-1" />
            {t("video_upload.footer")}
          </p>
          <p>
            <Languages className="inline-block w-4 h-4 text-teal-400 mr-1" />
            {t("video_upload.auto_detect")}
          </p>
          <p className="text-xs italic text-zinc-500">
            🌍 {t("video_upload.more_coming")}
          </p>
        </div>
      </div>
    </motion.div>
  );
}


