export function createOptimizationQueue() {
  const jobs = [];
  return {
    enqueue(mediaId) { jobs.push({ mediaId, status: 'QUEUED' }); return jobs.at(-1); },
    list() { return [...jobs]; },
    async process(worker) {
      const job = jobs.find((item) => item.status === 'QUEUED' || item.status === 'RETRY');
      if (!job) return null;
      job.status = 'PROCESSING';
      try {
        job.result = await worker(job.mediaId);
        job.status = 'DONE';
      } catch (error) {
        job.status = 'FAILED';
        job.error = 'MEDIA_PROCESSING_FAILED';
      }
      return { ...job };
    },
    retry(mediaId) {
      const job = jobs.find((item) => item.mediaId === mediaId && item.status === 'FAILED');
      if (!job) return false;
      job.status = 'RETRY';
      delete job.error;
      return true;
    },
  };
}
