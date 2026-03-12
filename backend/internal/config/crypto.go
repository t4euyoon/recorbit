package config

import (
	"crypto/aes"
	"crypto/cipher"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"log"
	"os"
)

var gcm cipher.AEAD

// InitCrypto initializes the AES-256-GCM cipher using ENCRYPTION_KEY from env.
// Falls back to SHA-256(JWT_SECRET) if ENCRYPTION_KEY is not set.
// Must be called once at startup before any config read/write.
func InitCrypto() error {
	keyHex := os.Getenv("ENCRYPTION_KEY")
	var keyBytes []byte

	if keyHex != "" {
		var err error
		keyBytes, err = hex.DecodeString(keyHex)
		if err != nil || len(keyBytes) != 32 {
			return fmt.Errorf("ENCRYPTION_KEY must be a 64-char hex string (32 bytes), got %d bytes", len(keyBytes))
		}
		log.Println("[Config] Using ENCRYPTION_KEY from environment.")
	} else {
		jwtSecret := os.Getenv("JWT_SECRET")
		if jwtSecret == "" {
			return fmt.Errorf("neither ENCRYPTION_KEY nor JWT_SECRET is set; cannot initialize encryption")
		}
		hash := sha256.Sum256([]byte(jwtSecret))
		keyBytes = hash[:]
		log.Println("[Config] ENCRYPTION_KEY not set; deriving from JWT_SECRET via SHA-256.")
	}

	block, err := aes.NewCipher(keyBytes)
	if err != nil {
		return fmt.Errorf("failed to create AES cipher: %w", err)
	}

	gcm, err = cipher.NewGCM(block)
	if err != nil {
		return fmt.Errorf("failed to create GCM: %w", err)
	}

	return nil
}

// Encrypt encrypts plaintext using AES-256-GCM and returns a hex-encoded string.
func Encrypt(plaintext string) (string, error) {
	if gcm == nil {
		return "", fmt.Errorf("encryption not initialized; call InitCrypto first")
	}

	nonce := make([]byte, gcm.NonceSize())
	if _, err := io.ReadFull(rand.Reader, nonce); err != nil {
		return "", fmt.Errorf("failed to generate nonce: %w", err)
	}

	ciphertext := gcm.Seal(nonce, nonce, []byte(plaintext), nil)
	return hex.EncodeToString(ciphertext), nil
}

// Decrypt decrypts a hex-encoded AES-256-GCM ciphertext and returns the plaintext.
func Decrypt(ciphertextHex string) (string, error) {
	if gcm == nil {
		return "", fmt.Errorf("encryption not initialized; call InitCrypto first")
	}

	ciphertext, err := hex.DecodeString(ciphertextHex)
	if err != nil {
		return "", fmt.Errorf("failed to decode hex ciphertext: %w", err)
	}

	nonceSize := gcm.NonceSize()
	if len(ciphertext) < nonceSize {
		return "", fmt.Errorf("ciphertext too short")
	}

	nonce, ciphertextBody := ciphertext[:nonceSize], ciphertext[nonceSize:]
	plaintext, err := gcm.Open(nil, nonce, ciphertextBody, nil)
	if err != nil {
		return "", fmt.Errorf("decryption failed: %w", err)
	}

	return string(plaintext), nil
}
