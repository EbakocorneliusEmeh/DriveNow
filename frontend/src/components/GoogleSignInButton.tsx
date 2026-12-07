"use client";

import { useEffect, useRef } from "react";
import { useGoogleOAuth } from "@react-oauth/google";

type GoogleSignInButtonProps = {
  disabled: boolean;
  onCredential: (token: string) => void;
  onError: (message: string) => void;
};

type GoogleIdentityApi = {
  initialize: (options: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
  }) => void;
  renderButton: (
    container: HTMLElement,
    options: { theme: "outline"; size: "large"; width: number },
  ) => void;
};

type GoogleIdentityState = {
  clientId: string;
  onCredential: ((credential: string) => void) | null;
  onError: (() => void) | null;
};

function GoogleSignInButtonContent({
  disabled,
  onCredential,
  onError,
}: GoogleSignInButtonProps) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  const { scriptLoadedSuccessfully } = useGoogleOAuth();
  const buttonRef = useRef<HTMLDivElement>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId || !scriptLoadedSuccessfully || !buttonRef.current) return;
    const buttonElement = buttonRef.current;

    const identityApi = (window as Window & {
      google?: { accounts?: { id?: GoogleIdentityApi } };
    }).google?.accounts?.id;
    if (!identityApi) {
      onErrorRef.current("Google sign-in could not be loaded. Please try again.");
      return;
    }

    const browserWindow = window as Window & {
      __drivenowGoogleIdentityState?: GoogleIdentityState;
    };
    const identityState = browserWindow.__drivenowGoogleIdentityState;
    if (identityState && identityState.clientId !== clientId) {
      onErrorRef.current("Google sign-in is configured with a different client ID.");
      return;
    }

    const state = identityState ?? {
      clientId,
      onCredential: null,
      onError: null,
    };
    browserWindow.__drivenowGoogleIdentityState = state;
    state.onCredential = (credential) => onCredentialRef.current(credential);
    state.onError = () => onErrorRef.current("Google sign-in was unsuccessful. Please try again.");

    if (!identityState) {
      identityApi.initialize({
        client_id: clientId,
        callback: (response) => {
          if (!response.credential) {
            state.onError?.();
            return;
          }
          state.onCredential?.(response.credential);
        },
      });
    }

    buttonElement.replaceChildren();
    identityApi.renderButton(buttonElement, {
      theme: "outline",
      size: "large",
      width: 400,
    });

    return () => {
      buttonElement.replaceChildren();
      state.onCredential = null;
      state.onError = null;
    };
  }, [clientId, scriptLoadedSuccessfully]);

  return (
    <div
      ref={buttonRef}
      className={disabled ? "pointer-events-none opacity-60" : ""}
      aria-label="Sign in with Google"
    />
  );
}

export default function GoogleSignInButton(props: GoogleSignInButtonProps) {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  if (!clientId) {
    return (
      <p className="text-sm text-[#9b3b32]">
        Google sign-in is not configured. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID in the frontend environment.
      </p>
    );
  }

  return <GoogleSignInButtonContent {...props} />;
}
