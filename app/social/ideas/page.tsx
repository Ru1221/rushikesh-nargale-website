import Ideas from "@/components/social/Ideas";

export const metadata = { title: "AI ideas" };

export default function IdeasPage() {
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900">AI ideas</h1>
        <p className="mt-1 text-sm text-slate-600">A week of post ideas. The AI is told not to invent clients, results or numbers. You still review every post before it goes out.</p>
      </div>
      <Ideas />
    </div>
  );
}
