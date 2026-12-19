type CallbackPreparation<T> = {
  stateKnown: boolean;
  answerCallback: () => Promise<unknown>;
  stripKeyboard: () => Promise<unknown>;
  restoreState: () => Promise<T>;
};

export async function prepareTelegramCallback<T>({
  stateKnown,
  answerCallback,
  stripKeyboard,
  restoreState,
}: CallbackPreparation<T>) {
  const [, , restoredState] = await Promise.all([
    answerCallback(),
    stripKeyboard(),
    stateKnown ? Promise.resolve(undefined) : restoreState(),
  ]);

  return restoredState;
}
