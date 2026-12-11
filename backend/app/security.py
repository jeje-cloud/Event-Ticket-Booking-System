from pwdlib import PasswordHash
from pwdlib.hashers.argon2 import Argon2Hasher


# Keep Argon2's memory use predictable for local/test environments while retaining
# a memory-hard hash. Adjust only through a deliberate security-parameter review.
password_hasher = PasswordHash(
    [Argon2Hasher(time_cost=2, memory_cost=19_456, parallelism=1)]
)
