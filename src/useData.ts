import {useEffect, useState} from "react";

// load tiene que ser siempre la misma función.
export function useData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | "error">();
  useEffect(() => {
    let live = true;
    load().then(d => live && setData(d), () => live && setData("error"));
    return () => { live = false };
  }, [load]);
  return [data, setData] as const;
}
