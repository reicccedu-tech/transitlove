import { DailyFlow } from "@/components/DailyFlow";

export default function Day1Page() {
  return (
    <main className="relative min-h-screen overflow-x-hidden">
      <div className="studio-backdrop" aria-hidden="true" />
      <div className="mx-auto min-h-screen w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8">
        <section className="glass-panel rounded-xl p-5 sm:p-7 lg:p-8">
          <DailyFlow />
        </section>
      </div>
    </main>
  );
}
