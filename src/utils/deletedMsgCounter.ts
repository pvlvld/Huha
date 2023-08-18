export const DeletedMsgCounter = {
  counter: 0,
  count_msg: () => {
    DeletedMsgCounter.counter++;
  },
  reset: () => {
    DeletedMsgCounter.counter = 0;
  },
};

export default DeletedMsgCounter;
