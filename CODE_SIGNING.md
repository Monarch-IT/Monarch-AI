# Code Signing Guide for Monarch-AI

## Overview

Code signing ensures users that your application is authentic and hasn't been tampered with. Windows will show a warning for unsigned applications.

## Options for Code Signing

### Option 1: Self-Signed Certificate (Free, for testing)

**Pros:**
- Free
- Good for internal testing
- Quick setup

**Cons:**
- Windows SmartScreen will still show warnings
- Not trusted by default
- Not suitable for public distribution

**Steps:**

```powershell
# Create self-signed certificate
$cert = New-SelfSignedCertificate `
    -Type CodeSigningCert `
    -Subject "CN=Monarch AI Team" `
    -KeyAlgorithm RSA `
    -KeyLength 2048 `
    -Provider "Microsoft Enhanced RSA and AES Cryptographic Provider" `
    -KeyExportPolicy Exportable `
    -KeyUsage DigitalSignature `
    -CertStoreLocation "Cert:\CurrentUser\My"

# Export certificate
$password = ConvertTo-SecureString -String "YourPassword" -Force -AsPlainText
Export-PfxCertificate `
    -Cert $cert `
    -FilePath "d:\Projects\Monarch-AI\certs\monarch-ai-cert.pfx" `
    -Password $password

# Export public key for distribution
Export-Certificate `
    -Cert $cert `
    -FilePath "d:\Projects\Monarch-AI\certs\monarch-ai-cert.cer"
```

### Option 2: Commercial Certificate (Recommended for production)

**Providers:**
- **DigiCert** - $474/year (most trusted)
- **Sectigo** - $179/year
- **GlobalSign** - $249/year
- **Certum** - $86/year (budget option)

**Steps:**
1. Purchase code signing certificate
2. Complete identity verification (can take 3-7 days)
3. Download certificate (.pfx file)
4. Store securely

### Option 3: Free Code Signing (SignPath.io)

**For Open Source Projects:**
- Free tier available
- Requires GitHub repository
- Automated signing via CI/CD

**Steps:**
1. Sign up at https://signpath.io
2. Connect GitHub repository
3. Configure signing policy
4. Integrate with build process

## Configuring electron-builder

Update `frontend/package.json`:

```json
{
  "build": {
    "win": {
      "certificateFile": "../certs/monarch-ai-cert.pfx",
      "certificatePassword": "YourPassword",
      "signDlls": true,
      "signingHashAlgorithms": ["sha256"],
      "target": ["nsis"]
    }
  }
}
```

**⚠️ Security Warning:** Never commit certificate password to git!

## Using Environment Variables

Better approach - use environment variables:

```json
{
  "build": {
    "win": {
      "certificateFile": "../certs/monarch-ai-cert.pfx",
      "certificatePassword": "${env.CERTIFICATE_PASSWORD}",
      "signDlls": true
    }
  }
}
```

Set environment variable:

```powershell
# Windows
$env:CERTIFICATE_PASSWORD = "YourPassword"

# Or create .env file (add to .gitignore!)
CERTIFICATE_PASSWORD=YourPassword
```

## Signing Process

### Manual Signing

```powershell
# Sign the executable
signtool sign /f "certs\monarch-ai-cert.pfx" `
    /p "YourPassword" `
    /fd SHA256 `
    /tr http://timestamp.digicert.com `
    /td SHA256 `
    "Set-Up\win-unpacked\Monarch-AI.exe"

# Verify signature
signtool verify /pa "Set-Up\win-unpacked\Monarch-AI.exe"
```

### Automated Signing (electron-builder)

electron-builder will automatically sign if certificate is configured:

```bash
npm run build
```

## Timestamping

Always use timestamping servers to ensure signatures remain valid even after certificate expires:

- DigiCert: `http://timestamp.digicert.com`
- Sectigo: `http://timestamp.sectigo.com`
- GlobalSign: `http://timestamp.globalsign.com`

## Verification

After signing, verify:

```powershell
# Check signature
Get-AuthenticodeSignature "Set-Up\win-unpacked\Monarch-AI.exe"

# Should show:
# Status: Valid
# SignerCertificate: CN=Monarch AI Team
```

## Recommended Approach for Monarch-AI

### For Development/Testing:
1. Use self-signed certificate
2. Distribute .cer file with installer
3. Users install certificate to trust it

### For Production:
1. Purchase Sectigo certificate ($179/year - good balance)
2. Configure electron-builder
3. Enable automatic signing
4. Use timestamping

## Next Steps

1. Decide on certificate type
2. Create/purchase certificate
3. Update package.json with certificate path
4. Test signing process
5. Verify signature on built executable

## Resources

- [electron-builder Code Signing](https://www.electron.build/code-signing)
- [Windows Code Signing](https://docs.microsoft.com/en-us/windows/win32/seccrypto/cryptography-tools)
- [SignPath.io](https://signpath.io)
