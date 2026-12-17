function Landing() {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <section className="mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-6 text-center">
        <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-emerald-700">
          Smart expense sharing
        </p>
        <h1 className="text-4xl font-bold sm:text-5xl">SplitMate</h1>
        <p className="mt-4 max-w-xl text-lg text-slate-600">
          A full-stack application for tracking shared expenses and settling
          balances clearly.
        </p>
      </section>
    </main>
  );
}

export default Landing;
