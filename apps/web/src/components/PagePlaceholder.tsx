export default function PagePlaceholder({ title }: { title: string }) {
  return (
    <div className="grid gap-2 rounded-[14px] border border-line bg-white p-6">
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
      <p className="text-mute">Halaman ini belum diisi. Edit file page.tsx di foldernya.</p>
    </div>
  );
}
