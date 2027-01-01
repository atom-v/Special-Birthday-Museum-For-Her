export function ErrorScreen({ title, detail }: { title: string; detail?: string }) {
  return (
    <div
      className="absolute inset-0 z-[60] flex flex-col items-center justify-center px-8 text-center"
      style={{ background: "radial-gradient(ellipse at 50% 40%, #fff4f8 0%, #fbdbe6 55%, #e3d4f7 100%)" }}
      role="alert"
    >
      <div className="text-5xl">🎀</div>
      <h1 className="mt-4 font-script text-5xl text-[#a34d7c]">{title}</h1>
      {detail && <p className="mt-4 max-w-lg text-[#8a4a6e]">{detail}</p>}
      <button className="btn-primary mt-8 cursor-pointer px-8 py-3 text-sm" onClick={() => window.location.reload()}>
        TRY AGAIN
      </button>
    </div>
  );
}
