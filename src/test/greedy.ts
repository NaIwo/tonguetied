// Fills the memory that Node does not limit, like a small file that unpacks to a huge one.
const taken: Buffer[] = [];
setInterval(() => taken.push(Buffer.alloc(64 * 1024 * 1024, 1)), 10);
