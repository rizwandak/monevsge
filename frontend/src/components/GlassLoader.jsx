export default function GlassLoader({ label = 'Memuat data...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-white border border-[#D2DBD5] rounded-2xl p-8 text-center space-y-3"
    >
      <div className="w-6 h-6 mx-auto rounded-full border-2 border-[#D2DBD5] border-t-[#0B4F3A] animate-spin motion-reduce:animate-none" />
      <p className="text-sm font-medium text-[#43524A]">{label}</p>
    </div>
  );
}
