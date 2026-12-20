#!/usr/bin/env bash
# Build exactly one image: systemd-boot on UEFI, GRUB only on legacy BIOS.
set -euo pipefail
[[ $# == 4 ]] || { echo "Usage: $0 ROOT ISO_TREE WORK OUTPUT" >&2; exit 2; }
root=$1 iso=$2 work=$3 output=$4
stage="$work/esp-stage"
esp="$work/elvora-esp.img"
python3 build/stage-efi.py --arch amd64 --root "$root" --live "$iso/casper" --dest "$stage"
# FAT32 includes the EFI stub kernel and entire initramfs. Reserve ample space
# and round up to MiB; never depend on the initramfs having a fixed size.
bytes=$(du -sb "$stage" | cut -f1)
mib=$(( (bytes + 1048575) / 1048576 + 64 ))
(( mib < 4096 )) || { echo "ESP exceeds supported size" >&2; exit 1; }
truncate -s "$((mib * 1048576))" "$esp"
mkfs.vfat -F 32 -n ELVORA_EFI "$esp"
mcopy -i "$esp" -s "$stage/EFI" "$stage/loader" "$stage/casper" ::/
# Read back critical paths before composing the hybrid image.
for file in EFI/BOOT/BOOTX64.EFI loader/loader.conf loader/entries/elvora-live.conf casper/vmlinuz casper/initrd; do
    mdir -i "$esp" "::/$file" >/dev/null
done
mkdir -p "$iso/boot/grub/i386-pc"
cat > "$work/grub-embedded.cfg" <<'CFG'
search --file --set=root /casper/filesystem.squashfs
set prefix=($root)/boot/grub
configfile $prefix/grub.cfg
CFG
cat > "$iso/boot/grub/grub.cfg" <<'CFG'
set default=0
set timeout=0
menuentry "Try Elvora OS (legacy BIOS)" {
    linux /casper/vmlinuz boot=casper console=ttyS0 console=tty0 quiet splash ---
    initrd /casper/initrd
}
menuentry "Try Elvora OS (safe graphics)" {
    linux /casper/vmlinuz boot=casper console=ttyS0 console=tty0 nomodeset plymouth.enable=0 ---
    initrd /casper/initrd
}
CFG
grub-mkimage -O i386-pc-eltorito -o "$iso/boot/grub/i386-pc/eltorito.img" \
    -p /boot/grub -c "$work/grub-embedded.cfg" biosdisk iso9660 part_gpt part_msdos \
    search search_fs_file normal configfile linux boot echo test
# The appended ESP is simultaneously the UEFI El Torito image and USB GPT
# partition. Do not copy it a second time into the ISO filesystem.
xorriso -as mkisofs -iso-level 3 -r -J -joliet-long -V ELVORA_OS -o "$output" \
    --grub2-mbr /usr/lib/grub/i386-pc/boot_hybrid.img -partition_offset 16 \
    -b boot/grub/i386-pc/eltorito.img --grub2-boot-info \
    -c boot/grub/boot.cat -no-emul-boot -boot-load-size 4 -boot-info-table \
    -append_partition 2 0xef "$esp" -appended_part_as_gpt \
    -eltorito-alt-boot -e --interval:appended_partition_2:all:: -no-emul-boot "$iso"
