#!/bin/bash
# Restore script for Pro Riddler
# Usage: ./scripts/restore.sh "SESSION_ID" "RELATIVE_FILE_PATH"
# Example: ./scripts/restore.sh "2026-12-11-10-30-00" "client/src/Pages/admin/Dashboard.jsx"

set -e

SESSION_ID="$1"
FILE_PATH="$2"

if [ -z "$SESSION_ID" ] || [ -z "$FILE_PATH" ]; then
  echo "Usage: ./scripts/restore.sh \"SESSION_ID\" \"RELATIVE_FILE_PATH\""
  echo ""
  echo "Available sessions:"
  find backups -name "MANIFEST.json" -exec dirname {} \; | sort -r | head -20
  exit 1
fi

BACKUP_FILE="backups/$(find backups -name "MANIFEST.json" -exec grep -l "\"sessionId\": \"$SESSION_ID\"" {} \; | head -1 | xargs dirname)/$FILE_PATH.backup"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "❌ Backup not found: $BACKUP_FILE"
  echo ""
  echo "Available backups for session $SESSION_ID:"
  find "backups" -path "*$SESSION_ID*" -name "*.backup" 2>/dev/null | head -20
  exit 1
fi

# Show diff before restore
echo "📋 Current file: $FILE_PATH"
echo "📋 Backup file: $BACKUP_FILE"
echo ""
echo "Diff preview:"
git diff "$FILE_PATH" 2>/dev/null | head -30 || echo "(no git diff available)"
echo ""
echo "Restoring..."

cp "$BACKUP_FILE" "$FILE_PATH"
echo "✅ Restored: $FILE_PATH"
echo ""
echo "Git status:"
git status "$FILE_PATH"