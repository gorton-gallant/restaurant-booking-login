import React, { useState } from 'react'
import { motion } from "framer-motion";
import { LogIn } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogClose,
} from "@/components/ui/dialog"

function App() {
  const [email, setEmail] = useState('');
  const [disableEmail, setDisableEmail] = useState(false);
  const [otc, setOtc] = useState('');
  const [showOtc, setShowOtc] = useState(false);
  const [isInvalid, setIsInvalid] = useState(false);
  const [redirectToken, setRedirectToken] = useState('');
  const [showDialog, setShowDialog] = useState(false);
  const params = new URLSearchParams(window.location.search);
  const redirect = params.get('redirect');
  const state = params.get('state');

  const service_url = 'https://tgallant-mcp-server.ngrok.app';
  // const service_url = 'http://localhost:8000';

  function base64urlToArrayBuffer(base64urlString) {
    // 1. Replace non-standard base64url characters with standard base64 characters
    //    '-' becomes '+' and '_' becomes '/'
    let base64 = base64urlString.replace(/-/g, '+').replace(/_/g, '/');

    // 2. Pad the string with '=' to make it a valid base64 string if necessary
    //    Base64 strings must have a length divisible by 4.
    while (base64.length % 4) {
      base64 += '=';
    }

    // 3. Decode the base64 string into a binary string
    //    window.atob() is used for this purpose
    const binaryString = window.atob(base64);

    // 4. Create an ArrayBuffer of the correct size
    const len = binaryString.length;
    const bytes = new Uint8Array(len);

    // 5. Populate the ArrayBuffer with the byte values from the binary string
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }

    // 6. Return the raw buffer
    return bytes.buffer;
  }

  function arrayBufferToBase64url(buffer) {
    // 1. Convert the ArrayBuffer to a binary string
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }

    // 2. Encode the binary string to standard base64 using window.btoa()
    const base64 = window.btoa(binary);

    // 3. Convert standard base64 to base64url format:
    //    Replace '+' with '-', '/' with '_', and remove '=' padding characters.
    const base64url = base64
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, ''); // Remove padding

    return base64url;
  }

  const issueVerify = async (credentialResponse, type) => {
    const response = await fetch(`${service_url}/${type}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentialResponse)
    });
    const data = await response.json();
    console.log('Webauthn response data is', data);
    if (data && data.status === 'success') {
      console.log('Redirecting back to ChatGPT', data.redirect_uri);
      window.location.href = data.redirect_uri;
    }
  };

  const handleSubmitEmail = (e) => {
    e.preventDefault();
    if (email) {
      console.log('Send email address to backend service');
      // make my first fetch call
      fetch(`${service_url}/request-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      })
        .then((resp) => {
          if (!resp.ok) {
            throw new Error();
          }
          return resp.json();
        })
        .then( async (data) => {
          console.log('Response data is', data);
          if (!data.message) {
            const publicKeyOptions = JSON.parse(data);
            console.log({publicKeyOptions});
            publicKeyOptions.challenge = base64urlToArrayBuffer(publicKeyOptions.challenge);
            // Convert allowed credential IDs too
            publicKeyOptions.allowCredentials.forEach(cred => {
              cred.id = base64urlToArrayBuffer(cred.id);
            });

            const assertion = await navigator.credentials.get({ publicKey: publicKeyOptions });
            console.log({ assertion });
            const assertionResponse = {
              email,
              redirect_uri: redirect,
              state,
              id: assertion.id,
              type: assertion.type,
              rawId: arrayBufferToBase64url(assertion.rawId),
              response: {
                authenticatorData: arrayBufferToBase64url(assertion.response.authenticatorData),
                clientDataJSON: arrayBufferToBase64url(assertion.response.clientDataJSON),
                signature: arrayBufferToBase64url(assertion.response.signature),
                userHandle: arrayBufferToBase64url(assertion.response.userHandle),
              }
            };
            await issueVerify(assertionResponse, 'authenticate');

          } else {
            setDisableEmail(true);
            setShowOtc(true);
          }
        })
        .catch((err) => {
          setDisableEmail(false);
          setShowOtc(false);
          console.log({ err });
        });
    }
  };

  const handleSubmitCode = (e) => {
    e.preventDefault();
    if (otc && otc.length === 6) {
      if (isInvalid) setIsInvalid(false);
      fetch(`${service_url}/verify-code`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          code: otc,
          redirect_uri: redirect,
          state,
          email,
        }),
      })
        .then((resp) => {
          if (!resp.ok) {
            throw new Error();
          }
          return resp.json();
        })
        .then((data) => {
          console.log('Response data is', data);
          if (data && data.status === 'success') {
            // here we can suggest passkey registration
            setRedirectToken(data.token);
            setShowDialog(true);
          }
        })
        .catch((err) => {
          console.log({ err });
          setIsInvalid(true);
          setOtc(''); // clear the code
        });
    }
  };

  const getRedirect = () => {
    console.log('Do I have a token?', redirectToken);
    if (redirectToken) {
      fetch(`${service_url}/auth/redirect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token: redirectToken,
        }),
      })
        .then((resp) => {
          if (!resp.ok) {
            throw new Error();
          }
          return resp.json();
        })
        .then((data) => {
          console.log('Opted out of webauthn response data is', data);
          if (data && data.status === 'success') {
            window.location.href = data.redirect_uri.redirect;
          }
        })
        .catch((err) => {
          console.log({ err });
        });
    }
  };

  const optOut = () => {
    setShowDialog(false);
    getRedirect();
  }

  const registerUser = async (email) => {
    setShowDialog(false);
    const response = await fetch(`${service_url}/register/authn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    const data = await response.json();
    const publicKeyOptions = JSON.parse(data);
    console.log({publicKeyOptions});

    publicKeyOptions.challenge = base64urlToArrayBuffer(publicKeyOptions.challenge);
    publicKeyOptions.user.id = base64urlToArrayBuffer(publicKeyOptions.user.id);

    let credential;
    try {
      credential = await navigator.credentials.create({ publicKey: publicKeyOptions });
    } catch (err) {
      console.error('Registration failed:', err);
      return;
    }

    const credentialResponse = {
      id: credential.id,
      rawId: arrayBufferToBase64url(credential.rawId),
      type: credential.type,
      response: {
        clientDataJSON: arrayBufferToBase64url(credential.response.clientDataJSON),
        attestationObject: arrayBufferToBase64url(credential.response.attestationObject),
      },
      redirect_uri: redirect,
      email,
      state,
    };

    await issueVerify(credentialResponse, 'register');
  }

  return (
    <>
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Would you like to register for PassKeys</DialogTitle>
            <DialogDescription>
              In the future, you could use your biometrics to login and bypass the One-time Code sequence.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="outline" onClick={() => optOut()}>No Thanks</Button>
            </DialogClose>
            <Button onClick={() => registerUser(email)}>Yes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6" style={{ margin: 10 }}>
        <Card className="col-span-1 lg:col-span-2 border-slate-400/10 bg-white">
          <CardContent className="p-6 bg-white">
            <div className="flex mb-4" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div className="flex gap-2 items-center" style={{ flexDirection: 'row' }}>
                <LogIn className="h-5 w-5 text-blue-950" />
                <h2 className="gap-2 text-lg font-medium text-blue-950">Sign In</h2>
              </div>
              <div className="text-blue-950">Enter your email address to receive a one-time login code.</div>
            </div>
            <div className="resy-input-wrapper">
              <Label className="resy-input-label text-blue-950 my-1" htmlFor="email">Email</Label>
              <Input
                className="text-black"
                type="email"
                id="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                disabled={disableEmail}
                placeholder="your-address@mail.com"
              />
            </div>
            <div className="flex" style={{ justifyContent: 'flex-end', width: '100%' }}>
              <Button
                id="login"
                size="lg"
                style={{ marginTop: 10 }}
                className="rounded-2xl bg-blue-600 text-white"
                disabled={disableEmail}
                onClick={(e) => handleSubmitEmail(e)}
              >
                Submit
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      { showOtc
        && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1 }}
          className="grid grid-cols-1 lg:grid-cols-5 gap-6"
          style={{ margin: 10 }}
        >
          <Card className="col-span-1 lg:col-span-2 border-slate-400/10 bg-white mt-4">
            <CardContent className="p-6 bg-white">
              <div className="flex mb-4" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
                <div className="text-blue-950">{`Please enter the one-time login code sent to ${email}`}.</div>
              </div>
              <div className="recomm-input-wrapper">
                <Label className="recomm-input-label text-blue-950 my-1" htmlFor="otc">One-time Code</Label>
                <Input
                  className="text-black"
                  type="number"
                  id="otc"
                  value={otc}
                  onChange={(e) => setOtc(e.target.value)}
                  required
                  placeholder="000000"
                />
                <div className="flex" style={{ width: '100%', justifyContent: 'center', height: 24, marginTop: 5 }}>
                  { isInvalid && <p className="text-red-700">Invalid Code, please try again!</p>}
                </div>
              </div>
              <div className="flex" style={{ justifyContent: 'flex-end', width: '100%',marginTop: 5 }}>
                <Button
                  id="resend"
                  variant="secondary"
                  size="lg"
                  style={{ marginRight: 10 }}
                  className="rounded-2xl"
                  onClick={(e) => handleSubmitEmail(e)}
                >
                  Resend OTC
                </Button>
                <Button
                  id="login"
                  size="lg"
                  className="rounded-2xl bg-blue-600 text-white"
                  onClick={(e) => handleSubmitCode(e)}
                >
                  Send OTC
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
        )}
    </>
  )
}

export default App
