// Reading and writing WAV, and a picture (PNG) of sounds: waveform above, spectrogram below.
#pragma once
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>

#include "se.hpp"

namespace io {

using Samples = std::vector<double>;

inline void put(std::string& out, std::uint32_t v, int bytes) {
    for (int i = 0; i < bytes; ++i) out += static_cast<char>((v >> (8 * i)) & 0xFF);
}

inline bool save(const std::string& path, const std::string& bytes) {
    std::error_code ignored;
    const auto folder = std::filesystem::path(path).parent_path();
    if (!folder.empty()) std::filesystem::create_directories(folder, ignored);
    std::ofstream f(path, std::ios::binary);
    f.write(bytes.data(), static_cast<std::streamsize>(bytes.size()));
    f.flush();
    return static_cast<bool>(f);
}

// 24-bit PCM, `channels` interleaved.
template <class T>
bool write_wav(const std::string& path, const std::vector<T>& x, int channels = 1, std::uint32_t rate = 48000) {
    std::string b = "RIFF";
    const auto data = static_cast<std::uint32_t>(x.size() * 3);
    put(b, 36 + data + (data & 1), 4);
    b += "WAVEfmt ";
    put(b, 16, 4); put(b, 1, 2); put(b, static_cast<std::uint32_t>(channels), 2); put(b, rate, 4);
    put(b, rate * static_cast<std::uint32_t>(channels) * 3, 4); put(b, static_cast<std::uint32_t>(channels) * 3, 2); put(b, 24, 2);
    b += "data";
    put(b, data, 4);
    for (const T s : x) put(b, static_cast<std::uint32_t>(static_cast<std::int32_t>(std::lround(std::clamp(static_cast<double>(s), -1.0, 1.0) * 8388607.0))), 3);
    if (data & 1) b += '\0';
    return save(path, b);
}

inline Samples at_48k(const Samples& x, double rate) {
    if (rate == 48000.0 || x.empty()) return x;
    const double step = rate / 48000.0, cut = std::min(1.0, 1.0 / step) * 0.96;
    Samples out(static_cast<std::size_t>(static_cast<double>(x.size()) / step));
    const int reach = static_cast<int>(std::ceil(24.0 / cut));
    for (std::size_t i = 0; i < out.size(); ++i) {
        const double at = static_cast<double>(i) * step;
        const auto mid = static_cast<std::ptrdiff_t>(at);
        double sum = 0;
        for (std::ptrdiff_t k = mid - reach; k <= mid + reach; ++k) {
            if (k < 0 || k >= static_cast<std::ptrdiff_t>(x.size())) continue;
            const double d = at - static_cast<double>(k), a = se::kPi * d * cut;
            const double w = 0.5 + 0.5 * std::cos(se::kPi * std::clamp(d / reach, -1.0, 1.0));
            sum += x[static_cast<std::size_t>(k)] * w * cut * (std::fabs(a) < 1e-9 ? 1.0 : std::sin(a) / a);
        }
        out[i] = sum;
    }
    return out;
}

// A WAV of 16, 24 or 32 bits, or 32-bit float, as mono at 48 kHz. False with a reason when it can't be read.
inline bool read_wav(const std::string& path, Samples& out, std::string& why) {
    std::error_code ignored;
    if (!std::filesystem::is_regular_file(path, ignored)) { why = "no such file: " + path; return false; }
    std::ifstream f(path, std::ios::binary);
    const std::string b((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    auto num = [&](std::size_t at, int bytes) {
        std::uint32_t v = 0;
        for (int i = 0; i < bytes && at + static_cast<std::size_t>(i) < b.size(); ++i) v |= static_cast<std::uint32_t>(static_cast<unsigned char>(b[at + static_cast<std::size_t>(i)])) << (8 * i);
        return v;
    };
    if (b.size() < 44 || b.compare(0, 4, "RIFF") != 0 || b.compare(8, 4, "WAVE") != 0) { why = "not a WAV file: " + path; return false; }
    std::uint32_t kind = 0, channels = 0, rate = 0, bits = 0;
    for (std::size_t at = 12; at + 8 <= b.size();) {
        const std::size_t size = num(at + 4, 4), body = at + 8;
        if (b.compare(at, 4, "fmt ") == 0) {
            kind = num(body, 2); channels = num(body + 2, 2); rate = num(body + 4, 4); bits = num(body + 14, 2);
            if (kind == 0xFFFE) kind = num(body + 24, 2);
        } else if (b.compare(at, 4, "data") == 0) {
            const std::size_t bytes = bits / 8, frame = bytes * channels;
            if (!((kind == 1 && (bits == 16 || bits == 24 || bits == 32)) || (kind == 3 && bits == 32)) || frame == 0 || rate < 8000) { why = "not 16, 24 or 32 bit PCM or 32 bit float: " + path; return false; }
            Samples x(std::min(size, b.size() - body) / frame);
            for (std::size_t i = 0; i < x.size(); ++i) {
                for (std::size_t c = 0; c < channels; ++c) {
                    const std::uint32_t raw = num(body + i * frame + c * bytes, static_cast<int>(bytes));
                    double v = 0;
                    if (kind == 3) { float s; std::memcpy(&s, &raw, 4); v = s; }
                    else v = static_cast<double>(static_cast<std::int32_t>(raw << (32 - bits))) / 2147483648.0;
                    x[i] += (std::isfinite(v) ? v : 0.0) / channels;
                }
            }
            out = at_48k(x, rate);
            if (out.empty()) why = "empty WAV: " + path;
            return !out.empty();
        }
        at = body + size + (size & 1);
    }
    why = "no sound data in " + path;
    return false;
}

// In place, size a power of two.
inline void fft(std::vector<double>& re, std::vector<double>& im) {
    const std::size_t n = re.size();
    for (std::size_t i = 1, j = 0; i < n; ++i) {
        std::size_t bit = n >> 1;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        if (i < j) { std::swap(re[i], re[j]); std::swap(im[i], im[j]); }
    }
    for (std::size_t len = 2; len <= n; len <<= 1) {
        std::vector<double> wr(len / 2), wi(len / 2);
        for (std::size_t k = 0; k < len / 2; ++k) {
            wr[k] = std::cos(-2.0 * se::kPi * static_cast<double>(k) / static_cast<double>(len));
            wi[k] = std::sin(-2.0 * se::kPi * static_cast<double>(k) / static_cast<double>(len));
        }
        for (std::size_t i = 0; i < n; i += len) {
            for (std::size_t k = 0; k < len / 2; ++k) {
                const std::size_t a = i + k, b = a + len / 2;
                const double xr = re[b] * wr[k] - im[b] * wi[k], xi = re[b] * wi[k] + im[b] * wr[k];
                re[b] = re[a] - xr; im[b] = im[a] - xi;
                re[a] += xr; im[a] += xi;
            }
        }
    }
}

// Power spectrum of `n` samples from `from` (outside the sound: zero), Hann window; bins 0..n/2.
inline std::vector<double> spectrum(const Samples& x, std::ptrdiff_t from, std::size_t n) {
    std::vector<double> re(n, 0.0), im(n, 0.0);
    for (std::size_t i = 0; i < n; ++i) {
        const std::ptrdiff_t k = from + static_cast<std::ptrdiff_t>(i);
        if (k >= 0 && k < static_cast<std::ptrdiff_t>(x.size())) re[i] = x[static_cast<std::size_t>(k)] * (0.5 - 0.5 * std::cos(2.0 * se::kPi * static_cast<double>(i) / static_cast<double>(n)));
    }
    fft(re, im);
    std::vector<double> p(n / 2 + 1);
    for (std::size_t i = 0; i < p.size(); ++i) p[i] = re[i] * re[i] + im[i] * im[i];
    return p;
}

inline bool write_png(const std::string& path, int w, int h, const std::vector<unsigned char>& rgb) {
    static const auto table = [] {
        std::array<std::uint32_t, 256> t{};
        for (std::uint32_t i = 0; i < 256; ++i) {
            std::uint32_t c = i;
            for (int k = 0; k < 8; ++k) c = c & 1 ? 0xEDB88320u ^ (c >> 1) : c >> 1;
            t[i] = c;
        }
        return t;
    }();
    auto big = [](std::uint32_t v) { return std::string{static_cast<char>(v >> 24), static_cast<char>(v >> 16), static_cast<char>(v >> 8), static_cast<char>(v)}; };
    std::string out = "\x89PNG\r\n\x1a\n";
    auto chunk = [&](const std::string& body) {
        std::uint32_t c = 0xFFFFFFFFu;
        for (const char ch : body) c = table[(c ^ static_cast<unsigned char>(ch)) & 0xFF] ^ (c >> 8);
        out += big(static_cast<std::uint32_t>(body.size() - 4)) + body + big(c ^ 0xFFFFFFFFu);
    };
    chunk("IHDR" + big(static_cast<std::uint32_t>(w)) + big(static_cast<std::uint32_t>(h)) + std::string("\x08\x02\x00\x00\x00", 5));
    std::string raw;
    for (int y = 0; y < h; ++y) {
        raw += '\0';
        raw.append(reinterpret_cast<const char*>(rgb.data()) + static_cast<std::ptrdiff_t>(y) * w * 3, static_cast<std::size_t>(w) * 3);
    }
    std::string z = "IDAT\x78\x01";
    std::uint32_t a = 1, b = 0;
    for (const char c : raw) { a = (a + static_cast<unsigned char>(c)) % 65521; b = (b + a) % 65521; }
    for (std::size_t at = 0; at < raw.size(); at += 65535) {
        const auto n = static_cast<std::uint32_t>(std::min<std::size_t>(65535, raw.size() - at));
        z += at + n >= raw.size() ? '\1' : '\0';
        put(z, n, 2); put(z, ~n & 0xFFFF, 2);
        z.append(raw, at, n);
    }
    chunk(z + big((b << 16) | a));
    chunk("IEND");
    return save(path, out);
}

// One row per sound, all on the same time axis and the same level scale. Spectrogram: 60 Hz (bottom) to 20 kHz, logarithmic.
inline bool picture(const std::string& path, const std::vector<Samples>& rows) {
    constexpr int kW = 900, kWave = 70, kSpec = 230, kGap = 10;
    const int h = static_cast<int>(rows.size()) * (kWave + kSpec + kGap);
    std::size_t longest = 1;
    for (const Samples& x : rows) longest = std::max(longest, x.size());
    std::vector<unsigned char> rgb(static_cast<std::size_t>(kW) * static_cast<std::size_t>(h) * 3, 255);
    auto dot = [&](int x, int y, int r, int g, int b) {
        const std::size_t at = (static_cast<std::size_t>(y) * kW + static_cast<std::size_t>(x)) * 3;
        rgb[at] = static_cast<unsigned char>(r); rgb[at + 1] = static_cast<unsigned char>(g); rgb[at + 2] = static_cast<unsigned char>(b);
    };
    const double per = static_cast<double>(longest) / kW;
    const std::size_t n = longest > 24000 ? 2048 : 1024;
    for (std::size_t row = 0; row < rows.size(); ++row) {
        const Samples& x = rows[row];
        const int top = static_cast<int>(row) * (kWave + kSpec + kGap);
        double peak = 1e-9, most = 1e-20;
        for (const double v : x) peak = std::max(peak, std::fabs(v));
        std::vector<std::vector<double>> col(kW);
        for (int c = 0; c < kW; ++c) {
            double lo = 0, hi = 0;
            for (auto i = static_cast<std::size_t>(c * per); i < std::min(x.size(), static_cast<std::size_t>((c + 1) * per) + 1); ++i) { lo = std::min(lo, x[i]); hi = std::max(hi, x[i]); }
            for (int y = 0; y < kWave; ++y) {
                const double v = 1.0 - 2.0 * y / (kWave - 1);
                if (v <= hi / peak + 0.015 && v >= lo / peak - 0.015) dot(c, top + y, 30, 90, 160);
            }
            col[static_cast<std::size_t>(c)] = spectrum(x, static_cast<std::ptrdiff_t>(c * per) - static_cast<std::ptrdiff_t>(n / 2), n);
            for (const double p : col[static_cast<std::size_t>(c)]) most = std::max(most, p);
        }
        for (int c = 0; c < kW; ++c) {
            for (int y = 0; y < kSpec; ++y) {
                const double hz = 60.0 * std::pow(20000.0 / 60.0, 1.0 - static_cast<double>(y) / (kSpec - 1));
                const double bin = hz * static_cast<double>(n) / 48000.0;
                const auto k = static_cast<std::size_t>(bin);
                const double p = col[static_cast<std::size_t>(c)][k] + (col[static_cast<std::size_t>(c)][k + 1] - col[static_cast<std::size_t>(c)][k]) * (bin - static_cast<double>(k));
                const double v = std::clamp(1.0 + std::log10(p / most + 1e-20) / 7.0, 0.0, 1.0);  // 70 dB
                dot(c, top + kWave + y, static_cast<int>(255 * std::clamp(2.2 * v - 0.6, 0.0, 1.0)), static_cast<int>(255 * v * v), static_cast<int>(255 * std::clamp(v < 0.5 ? 1.4 * v : 1.4 - 1.4 * v, 0.0, 1.0)));
            }
        }
        // A scale: lines at every 100 ms (white at every second) and at 100, 1000 and 10,000 Hz.
        for (int tick = 1; tick * 4800 < static_cast<int>(longest); ++tick) {
            const int c = static_cast<int>(tick * 4800 / per), v = tick % 10 == 0 ? 255 : 150;
            for (int y = kWave - 12; y < kWave + kSpec; y += tick % 10 == 0 ? 2 : 5) if (c < kW) dot(c, top + y, v, v, v);
        }
        for (const double hz : {100.0, 1000.0, 10000.0}) {
            const int y = static_cast<int>(std::lround((1.0 - std::log(hz / 60.0) / std::log(20000.0 / 60.0)) * (kSpec - 1)));
            for (int c = 0; c < kW; c += 6) dot(c, top + kWave + y, 200, 200, 200);
        }
    }
    return write_png(path, kW, h, rgb);
}

}  // namespace io
