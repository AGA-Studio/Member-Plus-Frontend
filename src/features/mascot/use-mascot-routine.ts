import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { clipOnAttention, nextClip, type MascotClip } from "@/lib/mascot";

type MascotRoutineOptions = {
  paused: boolean;
  pending: boolean;
  replyId: string | null;
};

type ReplyState = {
  id: string | null;
  waving: boolean;
};

export function useMascotRoutine({ paused, pending, replyId }: MascotRoutineOptions) {
  const [routineClip, setRoutineClip] = useState<MascotClip>("wave");
  const [replyState, setReplyState] = useState<ReplyState>({ id: replyId, waving: false });
  const lastAttentionRef = useRef(0);
  let replyWave = replyState.waving;

  if (replyId !== replyState.id || (paused && replyState.waving)) {
    replyWave = Boolean(replyId && replyId !== replyState.id && !paused);
    setReplyState({ id: replyId, waving: replyWave });
  }

  const clip = pending ? "think" : replyWave ? "wave" : routineClip;
  const clipRef = useRef(clip);

  useEffect(() => {
    lastAttentionRef.current = Date.now();
  }, []);

  useLayoutEffect(() => {
    clipRef.current = clip;
  }, [clip]);

  const onAttention = useCallback(() => {
    lastAttentionRef.current = Date.now();
    const attentionClip = clipOnAttention(clipRef.current);
    if (attentionClip) setRoutineClip(attentionClip);
  }, []);

  const onCycle = useCallback(() => {
    if (paused || pending) return;

    if (replyWave) {
      setReplyState({ id: replyId, waving: false });
      setRoutineClip(nextClip("wave", Date.now() - lastAttentionRef.current, Math.random()));
      return;
    }

    setRoutineClip((current) => nextClip(current, Date.now() - lastAttentionRef.current, Math.random()));
  }, [paused, pending, replyId, replyWave]);

  return { clip, onAttention, onCycle };
}
