package com.mahimabilling.company;

import java.io.ByteArrayInputStream;
import java.util.Base64;
import java.util.Iterator;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import com.mahimabilling.common.ApiException;

/** Validates uploaded images by content (not by client-supplied type) and builds data URLs. */
public final class ImageSupport {
    private static final int MAX_DIMENSION = 4000;

    private ImageSupport() {}

    public static String detectMime(byte[] data) {
        if (data == null || data.length < 4) return null;
        if ((data[0] & 0xFF) == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47) return "image/png";
        if ((data[0] & 0xFF) == 0xFF && (data[1] & 0xFF) == 0xD8 && (data[2] & 0xFF) == 0xFF) return "image/jpeg";
        return null;
    }

    public static String toDataUrl(byte[] data) {
        String mime = detectMime(data);
        return mime == null ? null : "data:" + mime + ";base64," + Base64.getEncoder().encodeToString(data);
    }

    public static void validate(byte[] data) {
        if (data == null || data.length == 0) throw ApiException.badRequest("Image file is empty");
        if (data.length > Company.MAX_IMAGE_BYTES) throw ApiException.badRequest("Image must be 512 KB or smaller");
        if (detectMime(data) == null) throw ApiException.badRequest("Only PNG or JPEG images are accepted");
        try (ImageInputStream in = ImageIO.createImageInputStream(new ByteArrayInputStream(data))) {
            Iterator<ImageReader> readers = ImageIO.getImageReaders(in);
            if (!readers.hasNext()) throw ApiException.badRequest("The file is not a valid image");
            ImageReader reader = readers.next();
            try {
                reader.setInput(in);
                if (reader.getWidth(0) > MAX_DIMENSION || reader.getHeight(0) > MAX_DIMENSION) {
                    throw ApiException.badRequest("Image dimensions must not exceed 4000 x 4000 pixels");
                }
            } finally {
                reader.dispose();
            }
        } catch (java.io.IOException | RuntimeException e) {
            if (e instanceof ApiException api) throw api;
            throw ApiException.badRequest("The file is not a valid image");
        }
    }
}
