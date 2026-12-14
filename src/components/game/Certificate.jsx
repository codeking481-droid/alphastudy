import React, { useRef } from "react";
import { Download } from "lucide-react";
import { certData, displaySubject } from "./shared.jsx";

/** Canvas-generated certificate PNG download (gold only when earned). */
export default function Certificate({ name, exam, result }) {
  const canvasRef = useRef(null);
  const data = certData({
    name: name || "Alpha Study Student",
    exam: exam || result?.exam || "WAEC",
    results: (result?.bySubject || []).filter((r) => r.total > 0)
      .map((r) => ({ subject: r.subject, pct: r.pct })),
    overallPct: result?.pct ?? 0,
    level: result?.level ?? result?.pct ?? 0,
    date: (result?.takenAt || new Date().toISOString()).slice(0, 10),
  });
  // Gold only for the earned Level 100 tier (overall >=75, no subject <50).
  const gold = data.level100 === true;

  const download = () => {
    const canvas = canvasRef.current || document.createElement("canvas");
    canvas.width = 1400; canvas.height = 990;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0B1210"; ctx.fillRect(0, 0, 1400, 990);
    ctx.strokeStyle = gold ? "#D4AF37" : "#10B981"; ctx.lineWidth = 6;
    ctx.strokeRect(48, 48, 1304, 894);
    ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 2;
    ctx.strokeRect(72, 72, 1256, 846);
    ctx.textAlign = "center";
    ctx.fillStyle = "#10B981"; ctx.font = "bold 34px system-ui, sans-serif";
    ctx.fillText("ALPHA STUDY", 700, 170);
    ctx.fillStyle = "#FFFFFF"; ctx.font = "800 64px system-ui, sans-serif";
    ctx.fillText(data.title || "Certificate of Completion", 700, 260);
    ctx.fillStyle = "#9CA3AF"; ctx.font = "30px system-ui, sans-serif";
    ctx.fillText("This certifies that", 700, 340);
    ctx.fillStyle = gold ? "#D4AF37" : "#FFFFFF"; ctx.font = "800 58px system-ui, sans-serif";
    ctx.fillText(String(data.name), 700, 425);
    ctx.fillStyle = "#D1D5DB"; ctx.font = "30px system-ui, sans-serif";
    ctx.fillText(`completed the Alpha Study 0 → 100 ${data.exam} path`, 700, 495);
    ctx.fillText(data.level100 ? `Level 100 tier · Overall ${data.overallPct}%` : `Final exam level: ${data.level}/100 · Overall ${data.overallPct}%`, 700, 545);
    const rows = (result?.bySubject || []).filter((r) => r.total > 0);
    ctx.font = "28px system-ui, sans-serif"; ctx.textAlign = "left";
    rows.forEach((r, i) => {
      const col = i % 2; const row = Math.floor(i / 2);
      const x = col === 0 ? 240 : 760; const y = 640 + row * 52;
      ctx.fillStyle = "#D1D5DB";
      ctx.fillText(displaySubject(data.exam, r.subject), x, y);
      ctx.fillStyle = "#10B981"; ctx.font = "bold 28px system-ui, sans-serif";
      ctx.fillText(r.grade, x + 330, y);
      ctx.font = "28px system-ui, sans-serif";
    });
    ctx.textAlign = "center"; ctx.fillStyle = "#9CA3AF"; ctx.font = "26px system-ui, sans-serif";
    ctx.fillText(`Issued ${data.date} · Alpha Study — honest scores, earned progress`, 700, 890);
    const a = document.createElement("a");
    a.download = `alpha-study-certificate-${data.exam.toLowerCase()}.png`;
    a.href = canvas.toDataURL("image/png");
    a.click();
  };

  return (
    <div>
      <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
      <button type="button" onClick={download} className="game-btn">
        <Download className="h-5 w-5" aria-hidden="true" /> Download Certificate
      </button>
    </div>
  );
}
