/**
 * Singleton Socket.io instance accessible across all controllers
 */
let _io = null;

const setIo = (io) => {
  _io = io;
};

const getIo = () => {
  if (!_io) {
    console.warn('⚠️  Socket.io not initialized yet');
  }
  return _io;
};

module.exports = { setIo, getIo };
