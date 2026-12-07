export function createUid() {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    const r = (Math.random() * 16) | 0,
      v = c == "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function treeShake<T extends object>({
  defaultConfig,
  userConfig,
}: {
  defaultConfig: T;
  userConfig: Partial<T>;
}): T {
  const supplied = userConfig as Record<string, unknown>;
  const finalConfig = { ...defaultConfig } as Record<string, unknown>;

  Object.keys(finalConfig).forEach((key) => {
    if (Object.hasOwn(supplied, key)) {
      const currentVal = supplied[key];
      // null keeps the default (typeof null is "object", not a config).
      if (currentVal === null) return;
      if (["boolean", "function"].includes(typeof currentVal)) {
        finalConfig[key] = currentVal;
      } else if (["string", "number"].includes(typeof currentVal)) {
        if (isValidUserValue(currentVal)) {
          finalConfig[key] = currentVal;
        }
      } else if (Array.isArray(finalConfig[key])) {
        if (checkArray({ userConfig: supplied, key })) {
          finalConfig[key] = currentVal;
        }
      } else if (checkObj({ userConfig: supplied, key })) {
        finalConfig[key] = treeShake({
          defaultConfig: finalConfig[key] as object,
          userConfig: currentVal as object,
        });
      }
    }
  });
  return finalConfig as T;
}

function isValidUserValue(val: unknown) {
  return ![null, undefined, NaN, Infinity, -Infinity].some((value) =>
    Object.is(value, val),
  );
}

function checkArray({
  userConfig,
  key,
}: {
  userConfig: Record<string, unknown>;
  key: string;
}) {
  return (
    Object.hasOwn(userConfig, key) &&
    Array.isArray(userConfig[key]) &&
    userConfig[key].length >= 0
  );
}

function checkObj({
  userConfig,
  key,
}: {
  userConfig: Record<string, unknown>;
  key: string;
}) {
  return (
    Object.hasOwn(userConfig, key) &&
    !Array.isArray(userConfig[key]) &&
    typeof userConfig[key] === "object"
  );
}

export function useNestedProp<T extends object>({
  defaultConfig,
  userConfig,
}: {
  defaultConfig: T;
  userConfig?: Partial<T>;
}) {
  if (!Object.keys(userConfig || {}).length) {
    return defaultConfig;
  }
  return treeShake({
    defaultConfig: defaultConfig,
    userConfig: userConfig ?? {},
  });
}
