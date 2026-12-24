"""Ephemeral loopback certificate, outside the server package."""
from cryptography import x509
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives import hashes,serialization
from datetime import datetime,timedelta,timezone
from pathlib import Path
import tempfile,subprocess,os,ipaddress
key=ec.generate_private_key(ec.SECP256R1())
name=x509.Name([x509.NameAttribute(x509.oid.NameOID.COMMON_NAME,'localhost')])
now=datetime.now(timezone.utc)
crt=(x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
 .serial_number(x509.random_serial_number()).not_valid_before(now-timedelta(minutes=3)).not_valid_after(now+timedelta(minutes=35))
 .add_extension(x509.SubjectAlternativeName([x509.IPAddress(ipaddress.ip_address('127.0.0.1'))]),critical=False)
 .sign(key,hashes.SHA256()))
with tempfile.TemporaryDirectory() as folder:
 p=Path(folder)
 (p/'test.crt').write_bytes(crt.public_bytes(serialization.Encoding.PEM))
 (p/'test.key').write_bytes(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
 subprocess.run(['node','scripts/test-invite.mjs',folder],check=True,env={**os.environ,'NODE_EXTRA_CA_CERTS':str(p/'test.crt')})
