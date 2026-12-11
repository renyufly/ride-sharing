/*
Package env provides a simple way to get environment variables.
*/
package env

import "os"

func GetString(key, fallback string) string {
	val, ok := os.LookupEnv(key)
	if !ok {
		return fallback
	}

	return val
}
