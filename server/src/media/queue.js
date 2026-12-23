export function createOptimizationQueue() {
  const jobs = [];
  return {
    enqueue(mediaId) { jobs.push({ mediaId, status: 'QUEUED' }); return jobs.at(-1); },
    list() { return [...jobs]; },
  };
}
