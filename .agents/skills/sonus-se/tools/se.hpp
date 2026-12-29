// A sound effect as a formula: text of a few hundred bytes in, samples out.
// No dependencies, no recordings, no exceptions; the same text and seed always give the same samples, and
// another seed gives a natural variation of the same sound. Copy this one file into a game to use it there.
//
// A recipe is one element per line (references/recipe.md):
//   sound length peak | tone | noise | grains | thump | strike | room
// Envelopes are "ms:dB" points joined by straight lines in dB, so an exponential decay is one line.
#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <map>
#include <string>
#include <string_view>
#include <vector>

#pragma push_macro("min")  // windows.h without NOMINMAX
#pragma push_macro("max")
#undef min
#undef max

namespace se {

inline constexpr double kPi = 3.14159265358979323846;
inline constexpr double kSilent = -80.0;  // dB: at or below this an envelope is silence

struct Point {
    double t = 0;   // seconds after the element's start
    double db = 0;  // level
};
using Env = std::vector<Point>;

struct Tone {
    double at = 0, hz = 440, hz2 = 0, glide = 0;     // hz2: where the pitch arrives after `glide` seconds
    double wander = 0, flutter = 0, rate = 8;        // slow random walk: cents, dB, changes per second
    double phase = 0;                                // turns
    Env env;
};
struct Noise {
    double at = 0, lo = 100, hi = 8000;              // the band
    double density = 0;                              // 0: smooth noise; else blows per second (crackle)
    double flutter = 0, rate = 12;
    std::uint64_t group = 0;                         // bands with the same number > 0 share their blows
    Env env;                                         // the band's RMS level
};
struct Grains {
    double at = 0, span = 0.2, lo = 500, hi = 4000;  // each grain is a damped sine between lo and hi
    int count = 20;
    double ring = 4, db = -12, spread = 6;           // cycles to 1/e; level and its random spread in dB
    std::string shape = "even";                      // even, front, bell, rise
};
struct Thump {
    double at = 0, swell = 0.004, db = -6;           // pressure of a swelling volume: (1 - x) exp(-x), x = t / swell
};
struct Strike {                                      // a body from its size and material, expanded into tones
    double at = 0, db = -6;
    std::string body = "bar", hold = "free", solid = "steel";
    double length = 0.1, width = 0.01, thick = 0.002;  // metres
    double hz = 0;                                   // > 0: the length is solved so that the first mode sounds hz
    double contact = 0.0003, damp = 0, hit = 0.2, ear = 0.35;  // seconds of contact; extra loss per cycle
    int modes = 12;
    int count = 1;                                   // > 1: that many strokes over `span`: creaks, rattles, ratchets
    double span = 0, uneven = 0.25, spread = 2;      // seconds; how irregular the gaps are; random level in dB
};
struct Room {
    double seconds = 0, db = -14, before = 0.012, bright = 5000;  // reverberation time to -60 dB, level, pre-delay, upper edge
};
struct Sound {
    std::string name = "unnamed";
    double length = 1, peak = 0.7;
    std::uint64_t seed = 1;
    std::vector<Tone> tones;
    std::vector<Noise> noises;
    std::vector<Grains> grains;
    std::vector<Thump> thumps;
    std::vector<Strike> strikes;
    Room room;
};

// ---------------------------------------------------------------- numbers

class Random {  // splitmix64: any seed is good, also small consecutive ones
public:
    explicit Random(std::uint64_t seed) : s_(seed) {}
    std::uint64_t next() {
        std::uint64_t z = (s_ += 0x9e3779b97f4a7c15ull);
        z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ull;
        z = (z ^ (z >> 27)) * 0x94d049bb133111ebull;
        return z ^ (z >> 31);
    }
    double unit() { return static_cast<double>(next() >> 11) * 0x1.0p-53; }
    double normal() { return std::sqrt(-2.0 * std::log(1.0 - unit())) * std::cos(2.0 * kPi * unit()); }

private:
    std::uint64_t s_;
};
inline std::uint64_t mix_seed(std::uint64_t a, std::uint64_t b) { return Random(a * 0x100000001b3ull ^ b).next(); }
inline double gain_of(double db) { return db <= kSilent ? 0.0 : std::pow(10.0, db / 20.0); }

inline double level_at(const Env& env, double t) {  // dB
    if (env.empty()) return 0.0;
    if (t < env.front().t || t > env.back().t) return kSilent;
    for (std::size_t i = 1; i < env.size(); ++i) {
        if (t > env[i].t) continue;
        const double span = env[i].t - env[i - 1].t;
        return span <= 0 ? env[i].db : env[i - 1].db + (env[i].db - env[i - 1].db) * (t - env[i - 1].t) / span;
    }
    return env.back().db;
}

// A slow random walk with deviation 1, `rate` new values per second, smoothly joined.
class Walk {
public:
    Walk(std::uint64_t seed, double rate) : random_(seed), rate_(std::max(0.01, rate)), a_(random_.normal()), b_(random_.normal()) {}
    double at(double t) {  // t must not go back
        while (t * rate_ >= static_cast<double>(step_ + 1)) {
            a_ = b_;
            b_ = random_.normal();
            ++step_;
        }
        const double x = t * rate_ - static_cast<double>(step_);
        return a_ + (b_ - a_) * x * x * (3.0 - 2.0 * x);
    }

private:
    Random random_;
    double rate_;
    double a_, b_;
    std::uint64_t step_ = 0;
};

struct Biquad {
    double b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0, z1 = 0, z2 = 0;
    static Biquad pass(bool high, double hz, double q, double rate) {
        const double w = 2.0 * kPi * std::clamp(hz, 1.0, rate * 0.49) / rate, c = std::cos(w), al = std::sin(w) / (2.0 * q), a0 = 1.0 + al;
        Biquad f;
        f.b1 = high ? -(1.0 + c) / a0 : (1.0 - c) / a0;
        f.b0 = f.b2 = high ? (1.0 + c) / 2.0 / a0 : (1.0 - c) / 2.0 / a0;
        f.a1 = -2.0 * c / a0;
        f.a2 = (1.0 - al) / a0;
        return f;
    }
    double run(double x) {
        const double y = b0 * x + z1;
        z1 = b1 * x - a1 * y + z2;
        z2 = b2 * x - a2 * y;
        return y;
    }
};

// The band lo..hi with fourth-order edges.
class Band {
public:
    Band(double lo, double hi, double rate)
        : f_{Biquad::pass(true, lo, 0.541, rate), Biquad::pass(true, lo, 1.307, rate), Biquad::pass(false, hi, 0.541, rate),
             Biquad::pass(false, hi, 1.307, rate)} {}
    double run(double x) {
        for (Biquad& f : f_) x = f.run(x);
        return x;
    }
    // RMS of white noise of deviation 1 after the band.
    static double noise_rms(double lo, double hi, double rate) {
        Band b(lo, hi, rate);
        double sum = 0;
        const int n = static_cast<int>(std::min(rate, 12.0 * rate / std::max(20.0, lo)));
        for (int i = 0; i < n; ++i) {
            const double y = b.run(i == 0 ? 1.0 : 0.0);
            sum += y * y;
        }
        return std::sqrt(std::max(1e-20, sum));
    }

private:
    std::array<Biquad, 4> f_;
};

// ---------------------------------------------------------------- bodies

struct Solid {
    double young, density, poisson, loss;  // Pa, kg/m^3, -, energy share lost per radian
};
inline bool solid_named(std::string_view name, Solid& out) {
    struct Row { std::string_view name; Solid s; };
    static constexpr Row rows[] = {
        {"steel", {200e9, 7850, 0.29, 0.0006}}, {"bronze", {105e9, 8800, 0.34, 0.0005}}, {"glass", {70e9, 2500, 0.22, 0.002}},
        {"stone", {50e9, 2600, 0.25, 0.008}},   {"wood", {10e9, 650, 0.33, 0.018}},      {"plywood", {9e9, 600, 0.30, 0.025}},
        {"plastic", {2.5e9, 1150, 0.40, 0.05}}, {"paper", {3e9, 750, 0.30, 0.08}},       {"ice", {9e9, 917, 0.33, 0.006}}};
    for (const Row& r : rows) {
        if (r.name == name) { out = r.s; return true; }
    }
    return false;
}

// Euler-Bernoulli bars (free, clamped at one end, or pinned) and thin plates pinned all round.
inline std::vector<Tone> tones_of(Strike s, double rate, std::uint64_t seed) {
    std::vector<Tone> out;
    Random random(seed);
    s.hit = std::clamp(s.hit + 0.015 * random.normal(), 0.0, 1.0);  // nobody hits the same spot twice
    s.db += 0.5 * random.normal();
    Solid m{};
    if (!solid_named(s.solid, m)) return out;
    struct Mode { double hz, weight; };
    std::vector<Mode> modes;
    const double c = std::sqrt(m.young / m.density);
    double first = 0;
    if (s.body == "plate") {
        const double d = std::sqrt(m.young * s.thick * s.thick / (12.0 * m.density * (1.0 - m.poisson * m.poisson)));
        for (int i = 1; i <= 8; ++i) {
            for (int j = 1; j <= 8; ++j) {
                const double hz = kPi / 2.0 * d * (i * i / (s.length * s.length) + j * j / (s.width * s.width));
                modes.push_back({hz, std::sin(i * kPi * s.hit) * std::sin(j * kPi * (s.hit + 0.07)) * std::sin(i * kPi * s.ear) * std::sin(j * kPi * (s.ear + 0.11))});
            }
        }
        first = kPi / 2.0 * d * (1 / (s.length * s.length) + 1 / (s.width * s.width));
    } else {
        for (int n = 1; n <= 10; ++n) {
            double k = n * kPi, sg = 1;  // pinned
            const bool clamp = s.hold == "clamp", pin = s.hold == "pin";
            if (clamp) k = n == 1 ? 1.87510 : n == 2 ? 4.69409 : (n - 0.5) * kPi;
            if (!clamp && !pin) k = n == 1 ? 4.73004 : (n + 0.5) * kPi;
            if (clamp) sg = (std::cosh(k) + std::cos(k)) / (std::sinh(k) + std::sin(k));
            if (!clamp && !pin) sg = (std::cosh(k) - std::cos(k)) / (std::sinh(k) - std::sin(k));
            auto shape = [&](double x) {
                const double a = k * x;
                if (pin) return std::sin(a);
                if (k > 20) {  // the same without the difference of two huge numbers; the last term is the far end
                    const double far_end = (std::cos(k) - std::sin(k)) * std::exp(a - k);
                    return clamp ? std::exp(-a) - std::cos(a) + std::sin(a) - far_end : std::exp(-a) + std::cos(a) - std::sin(a) + far_end;
                }
                return clamp ? std::cosh(a) - std::cos(a) - sg * (std::sinh(a) - std::sin(a)) : std::cosh(a) + std::cos(a) - sg * (std::sinh(a) + std::sin(a));
            };
            const double hz = k * k / (2.0 * kPi * s.length * s.length) * s.thick / std::sqrt(12.0) * c;
            if (n == 1) first = hz;
            modes.push_back({hz, shape(s.hit) * shape(s.ear)});
        }
    }
    const double tune = s.hz > 0 && first > 0 ? s.hz / first : 1.0;
    std::sort(modes.begin(), modes.end(), [](const Mode& a, const Mode& b) { return a.hz < b.hz; });
    double top = 0;
    for (Mode& mode : modes) {
        mode.hz *= tune;
        // What a half-sine push of `contact` seconds puts into this mode, and how well a small body radiates low sound.
        const double x = 2.0 * mode.hz * s.contact, below = 1.0 - x * x;
        mode.weight *= std::fabs(below) < 1e-3 ? kPi / 4.0 : std::cos(kPi * x / 2.0) / below;
        if (mode.hz < 25 || mode.hz > rate * 0.45) mode.weight = 0;
        top = std::max(top, std::fabs(mode.weight));
    }
    if (top <= 0) return out;
    const double rise = std::clamp(s.contact, 0.0002, 0.003);
    int left = s.modes;
    for (const Mode& mode : modes) {
        const double share = std::fabs(mode.weight) / top;
        if (share < 0.003 || left-- <= 0) continue;
        const double seconds = 1.0 / (kPi * mode.hz * (m.loss + s.damp));  // to 1/e
        const double db = s.db + 20.0 * std::log10(share), fall = std::min(60.0, db - kSilent);
        Tone t;
        t.at = s.at;
        t.hz = mode.hz * std::pow(2.0, random.normal() * 3.0 / 1200.0);
        t.phase = mode.weight < 0 ? 0.5 : 0.0;
        t.env = {{0, db - 60}, {rise, db}, {rise + seconds * fall / 8.686, db - fall}};
        out.push_back(t);
    }
    return out;
}

// ---------------------------------------------------------------- rendering

namespace detail {
// Calls fn(i, gain) for every sample of the envelope, starting at `at`; gains move by a constant factor inside a segment.
template <class Fn>
void along(const Env& env, double at, double rate, std::size_t frames, Fn fn) {
    if (env.empty()) return;
    const auto first = static_cast<std::ptrdiff_t>(std::ceil(std::max(0.0, at + env.front().t) * rate));
    const auto last = std::min(static_cast<std::ptrdiff_t>(std::floor((at + env.back().t) * rate)), static_cast<std::ptrdiff_t>(frames) - 1);
    double g = 0;
    constexpr std::ptrdiff_t kStep = 32;
    for (std::ptrdiff_t b = first; b <= last; b += kStep) {
        // Short segments (attacks) are followed sample by sample, long ones by a factor per block.
        const double t0 = static_cast<double>(b) / rate - at, t1 = static_cast<double>(b + kStep) / rate - at;
        bool knot = false;
        for (const Point& p : env) knot = knot || (p.t > t0 && p.t <= t1);
        const double a = level_at(env, t0), z = knot ? a : level_at(env, t1);
        const double k = std::pow(10.0, (z - a) / 20.0 / static_cast<double>(kStep));
        g = std::pow(10.0, a / 20.0);
        for (std::ptrdiff_t i = b; i < b + kStep && i <= last; ++i) {
            const double db = knot ? level_at(env, static_cast<double>(i) / rate - at) : 0.0;
            const double gain = knot ? std::pow(10.0, db / 20.0) : g;
            if (i >= 0 && static_cast<std::size_t>(i) < frames) fn(static_cast<std::size_t>(i), gain);
            g *= k;
        }
    }
}
}  // namespace detail

inline void add_tone(std::vector<double>& out, const Tone& t, double rate, std::uint64_t seed) {
    if (t.hz <= 0 || t.hz >= rate * 0.5) return;
    Walk pitch(mix_seed(seed, 1), t.rate), level(mix_seed(seed, 2), t.rate);
    double phase = t.phase, step = 0, wobble = 1;
    std::size_t n = 0;
    detail::along(t.env, t.at, rate, out.size(), [&](std::size_t i, double g) {
        if (n % 32 == 0) {
            const double s = static_cast<double>(n) / rate;
            double hz = t.hz;
            if (t.hz2 > 0) hz *= std::pow(t.hz2 / t.hz, t.glide > 0 ? std::min(1.0, s / t.glide) : 1.0);
            if (t.wander > 0) hz *= std::pow(2.0, t.wander * pitch.at(s) / 1200.0);
            step = hz < rate * 0.5 ? hz / rate : 0.0;  // above what the rate can carry: silent
            if (t.flutter > 0) wobble = std::pow(10.0, t.flutter * level.at(s) / 20.0);
        }
        if (step > 0) out[i] += g * wobble * std::sin(2.0 * kPi * phase);
        phase += step;
        phase -= std::floor(phase);
        ++n;
    });
}

// `own`: the line's own stream, used unless the line belongs to a group.
inline void add_noise(std::vector<double>& out, const Noise& e, double rate, std::uint64_t seed, std::uint64_t own) {
    const double hi = std::min(e.hi, rate * 0.47);
    if (e.env.empty() || e.lo >= hi) return;
    Random random(e.group > 0 ? mix_seed(seed, 100 + e.group) : own);
    Walk level(mix_seed(seed, 7 + static_cast<std::uint64_t>(e.lo)), e.rate);
    Band band(e.lo, hi, rate);
    const double unit = 1.0 / Band::noise_rms(e.lo, hi, rate);
    const double chance = e.density > 0 ? std::min(1.0, e.density / rate) : 1.0;
    const double size = chance < 1.0 ? 1.0 / std::sqrt(chance) : std::sqrt(3.0);
    auto source = [&] {
        const double u = random.unit();
        if (chance >= 1.0) return size * (2.0 * u - 1.0);
        if (u >= chance) return 0.0;
        return u < chance * 0.5 ? size : -size;
    };
    if (chance >= 1.0) {  // let the filter settle, so the first samples already have the band's level
        for (int i = 0, n = static_cast<int>(std::min(rate * 0.05, 3.0 * rate / e.lo)); i < n; ++i) band.run(source());
    }
    double wobble = 1;
    std::size_t n = 0;
    detail::along(e.env, e.at, rate, out.size(), [&](std::size_t i, double g) {
        if (e.flutter > 0 && n % 32 == 0) wobble = std::pow(10.0, e.flutter * level.at(static_cast<double>(n) / rate) / 20.0);
        // Crackle is shaped before the band, so a blow rings out; smooth noise after it, so the attack stays sharp.
        out[i] += chance < 1.0 ? band.run(source() * g * wobble) * unit : band.run(source()) * unit * g * wobble;
        ++n;
    });
}

inline void add_grains(std::vector<double>& out, const Grains& e, double rate, std::uint64_t seed) {
    Random random(seed);
    for (int k = 0; k < e.count; ++k) {
        double u = random.unit();
        if (e.shape == "front") u *= u;
        if (e.shape == "rise") u = 1.0 - (1.0 - u) * (1.0 - u) * 0.9 - 0.1 * (1.0 - u);
        if (e.shape == "bell") u = 0.5 * (u + random.unit());
        const double hz = e.lo * std::pow(std::max(1.0, e.hi / e.lo), random.unit());
        const double g = gain_of(e.db + e.spread * random.normal()) * (random.unit() < 0.5 ? -1.0 : 1.0);
        const double fade = std::max(1.0, e.ring) / hz;
        const auto from = static_cast<std::size_t>(std::max(0.0, e.at + e.span * u) * rate);
        const auto n = static_cast<std::size_t>(7.0 * fade * rate);
        for (std::size_t i = 0; i < n && from + i < out.size(); ++i) {
            const double t = static_cast<double>(i) / rate;
            out[from + i] += g * std::exp(-t / fade) * std::sin(2.0 * kPi * hz * t);
        }
    }
}

inline void add_thump(std::vector<double>& out, const Thump& e, double rate) {
    const double g = gain_of(e.db), swell = std::max(0.00005, e.swell);
    const auto from = static_cast<std::size_t>(std::max(0.0, e.at) * rate);
    for (std::size_t i = from; i < out.size(); ++i) {
        const double x = static_cast<double>(i - from) / rate / swell;
        if (x > 30) break;
        out[i] += g * std::min(1.0, x * swell / 0.0003) * (1.0 - x) * std::exp(-x);
    }
}

// Eight delay lines that feed each other (Householder), each losing 60 dB in `seconds`.
inline void add_room(std::vector<double>& out, const Room& r, double rate) {
    if (r.seconds <= 0) return;
    constexpr double kMs[8] = {29.7, 34.1, 37.9, 41.3, 47.9, 53.3, 59.7, 67.1};
    std::array<std::vector<double>, 8> line;
    std::array<std::size_t, 8> at{};
    std::array<double, 8> keep{}, low{};
    for (std::size_t k = 0; k < 8; ++k) {
        line[k].assign(static_cast<std::size_t>(kMs[k] * 0.001 * rate), 0.0);
        keep[k] = std::pow(10.0, -3.0 * kMs[k] * 0.001 / r.seconds);
    }
    const double soft = 1.0 - std::exp(-2.0 * kPi * r.bright / rate), g = gain_of(r.db);
    const auto before = static_cast<std::size_t>(r.before * rate);
    const std::vector<double> dry = out;
    for (std::size_t i = before; i < out.size(); ++i) {
        double y[8], sum = 0;
        for (std::size_t k = 0; k < 8; ++k) {
            y[k] = line[k][at[k]];
            sum += y[k];
        }
        for (std::size_t k = 0; k < 8; ++k) {
            low[k] += soft * ((y[k] - 0.25 * sum) - low[k]);
            line[k][at[k]] = dry[i - before] + keep[k] * low[k];
            at[k] = (at[k] + 1) % line[k].size();
        }
        out[i] += g * (y[0] - y[1] + y[2] - y[3] + y[4] - y[5] + y[6] - y[7]) * 0.6;
    }
}

// The sum of all elements as written, before the final level. `seed` replaces the recipe's own when it isn't 0.
inline std::vector<double> render_raw(const Sound& s, double rate, std::uint64_t seed = 0) {
    std::vector<double> out(static_cast<std::size_t>(std::max(0.0, s.length) * rate), 0.0);
    const std::uint64_t base = seed != 0 ? seed : s.seed;
    // Counted per kind, so that a new line at the end leaves the chance of all others alone.
    std::uint64_t tone = 10000, strike = 20000, noise = 30000, grain = 40000;
    for (const Tone& t : s.tones) add_tone(out, t, rate, mix_seed(base, tone++));
    for (const Strike& k : s.strikes) {
        const std::uint64_t own = mix_seed(base, strike++);
        Random random(mix_seed(own, 1));
        const double gap = k.span / std::max(1, k.count);
        for (int i = 0; i < k.count; ++i) {
            Strike one = k;
            if (i > 0) one.at = std::max(0.0, k.at + gap * (i + k.uneven * std::clamp(random.normal(), -2.0, 2.0)));
            if (k.count > 1) one.db += k.spread * random.normal();
            const std::uint64_t stroke = mix_seed(own, 100 + static_cast<std::uint64_t>(i));
            std::uint64_t m = 1;
            for (const Tone& t : tones_of(one, rate, stroke)) add_tone(out, t, rate, mix_seed(stroke, m++));
        }
    }
    for (const Noise& e : s.noises) add_noise(out, e, rate, mix_seed(base, 50), mix_seed(base, noise++));
    for (const Grains& e : s.grains) add_grains(out, e, rate, mix_seed(base, grain++));
    for (const Thump& e : s.thumps) add_thump(out, e, rate);
    add_room(out, s.room, rate);
    return out;
}

// The finished sound: faded over the last 3 ms so that nothing clicks. The recipe's own seed reaches `peak`; other
// seeds (sound.seed + 1, + 2, ...) use the same gain, so variations stay equally loud although their highest sample differs.
inline std::vector<float> render(const Sound& s, double rate = 48000, std::uint64_t seed = 0) {
    auto top_of = [](const std::vector<double>& x) {
        double top = 0;
        for (const double v : x) top = std::max(top, std::fabs(v));
        return top;
    };
    std::vector<double> raw = render_raw(s, rate, seed);
    const double own = seed == 0 || seed == s.seed ? top_of(raw) : top_of(render_raw(s, rate));
    const double top = std::max(own, top_of(raw) * s.peak);  // never above 1
    const std::size_t fade = std::min(raw.size(), static_cast<std::size_t>(0.003 * rate));
    for (std::size_t i = 0; i < fade; ++i) raw[raw.size() - 1 - i] *= static_cast<double>(i) / static_cast<double>(fade);
    std::vector<float> out(raw.size());
    if (top > 0 && std::isfinite(top)) {
        for (std::size_t i = 0; i < raw.size(); ++i) out[i] = static_cast<float>(raw[i] * s.peak / top);
    }
    return out;
}

// ---------------------------------------------------------------- text

namespace detail {
// Decimal numbers only, and always with a point: strtod would follow the language of the player's system.
inline bool number(std::string_view text, double& out) {
    const bool minus = !text.empty() && text[0] == '-';
    if (minus || (!text.empty() && text[0] == '+')) text.remove_prefix(1);
    double v = 0, unit = 0;
    int digits = 0;
    for (const char c : text) {
        if (c == '.' && unit == 0) { unit = 1; continue; }
        if (c < '0' || c > '9' || ++digits > 18) return false;
        v = v * 10.0 + (c - '0');
        if (unit > 0) unit *= 10.0;
    }
    out = (minus ? -v : v) / (unit > 0 ? unit : 1.0);
    return digits > 0;
}
inline bool envelope(std::string_view text, Env& out) {
    while (!text.empty()) {
        const std::size_t cut = text.find(',');
        const std::string_view one = text.substr(0, cut);
        const std::size_t colon = one.find(':');
        Point p;
        if (colon == std::string_view::npos || !number(one.substr(0, colon), p.t) || !number(one.substr(colon + 1), p.db)) return false;
        if (p.t < 0 || p.t > 20000 || p.db < -200 || p.db > 40) return false;
        p.t *= 0.001;
        if (!out.empty() && p.t < out.back().t) return false;
        out.push_back(p);
        text = cut == std::string_view::npos ? std::string_view{} : text.substr(cut + 1);
    }
    return !out.empty();
}
}  // namespace detail

// Reads a recipe. Empty `error` means it was understood completely: unknown words are errors, never ignored.
inline Sound parse(std::string_view text, std::string& error) {
    Sound s;
    error.clear();
    int row = 0;
    bool named = false;
    double work = 0;  // seconds of sines to add up
    while (!text.empty() && error.empty()) {
        const std::size_t end = text.find('\n');
        std::string line(text.substr(0, end));
        text = end == std::string_view::npos ? std::string_view{} : text.substr(end + 1);
        ++row;
        line = line.substr(0, line.find('#'));
        std::vector<std::string> words(1);
        for (const char c : line) {
            if (c == ' ' || c == '\t' || c == '\r') words.emplace_back();
            else words.back() += c;
        }
        words.erase(std::remove(words.begin(), words.end(), std::string()), words.end());
        if (words.empty()) continue;
        const std::string kind = words[0];
        std::map<std::string, std::string> f;
        std::size_t first = 1;
        if (kind == "sound") {
            if (words.size() < 2 || words[1].find('=') != std::string::npos) error = "sound needs a name";
            else if (named) error = "only one sound in a recipe";
            else s.name = words[1];
            named = true;
            first = 2;
        } else if (!named) {
            error = "the recipe begins with: sound NAME";
        }
        for (std::size_t i = first; i < words.size() && error.empty(); ++i) {
            const std::size_t eq = words[i].find('=');
            if (eq == std::string::npos || !f.emplace(words[i].substr(0, eq), words[i].substr(eq + 1)).second) error = "not a new key=value: " + words[i];
        }
        auto num = [&](const char* key, double& out, double scale, double lo, double hi) {
            const auto it = f.find(key);
            if (it == f.end() || !error.empty()) return;
            double v = 0;
            if (!detail::number(it->second, v) || v < lo || v > hi) error = std::string(key) + " must be a number from " + std::to_string(lo) + " to " + std::to_string(hi);
            else out = v * scale;
            f.erase(it);
        };
        auto word = [&](const char* key, std::string& out, std::initializer_list<const char*> allowed) {
            const auto it = f.find(key);
            if (it == f.end() || !error.empty()) return;
            const bool ok = std::any_of(allowed.begin(), allowed.end(), [&](const char* a) { return it->second == a; });
            if (!ok) error = std::string(key) + " can't be " + it->second;
            out = it->second;
            f.erase(it);
        };
        auto env = [&](Env& out) {
            const auto it = f.find("env");
            if (!error.empty()) return;
            if (it == f.end() || !detail::envelope(it->second, out)) error = "env needs rising ms:dB points (0 to 20000, -200 to 40), such as 0:-60,2:0,300:-60";
            else f.erase(it);
        };
        constexpr double kMs = 0.001;
        if (!error.empty()) {
        } else if (kind == "sound") {
            double seed = 1;
            num("length", s.length, kMs, 5, 20000);
            num("peak", s.peak, 1, 0.001, 1);
            num("seed", seed, 1, 1, 4e9);
            s.seed = static_cast<std::uint64_t>(seed);
        } else if (kind == "tone") {
            Tone t;
            num("at", t.at, kMs, 0, 20000); num("hz", t.hz, 1, 10, 23000); num("hz2", t.hz2, 1, 10, 23000); num("glide", t.glide, kMs, 0, 20000);
            num("wander", t.wander, 1, 0, 200); num("flutter", t.flutter, 1, 0, 12); num("rate", t.rate, 1, 0.1, 100); num("phase", t.phase, 1, 0, 1);
            env(t.env);
            s.tones.push_back(t);
        } else if (kind == "noise") {
            Noise e;
            double group = 0;
            num("at", e.at, kMs, 0, 20000); num("lo", e.lo, 1, 20, 20000); num("hi", e.hi, 1, 30, 23000); num("density", e.density, 1, 0, 48000);
            num("flutter", e.flutter, 1, 0, 12); num("rate", e.rate, 1, 0.1, 200); num("group", group, 1, 0, 1e6);
            e.group = static_cast<std::uint64_t>(group);
            env(e.env);
            if (error.empty() && e.hi <= e.lo) error = "hi must be above lo";
            s.noises.push_back(e);
        } else if (kind == "grains") {
            Grains e;
            double count = e.count;
            num("at", e.at, kMs, 0, 20000); num("span", e.span, kMs, 0, 20000); num("count", count, 1, 1, 5000); num("lo", e.lo, 1, 20, 20000);
            num("hi", e.hi, 1, 20, 20000); num("ring", e.ring, 1, 1, 200); num("db", e.db, 1, -80, 12); num("spread", e.spread, 1, 0, 24);
            word("shape", e.shape, {"even", "front", "bell", "rise"});
            e.count = static_cast<int>(count);
            if (error.empty() && e.hi < e.lo) error = "hi must not be below lo";
            work += e.count * std::min(20.0, 7.0 * e.ring / std::sqrt(e.lo * e.hi));
            s.grains.push_back(e);
        } else if (kind == "thump") {
            Thump e;
            num("at", e.at, kMs, 0, 20000); num("swell", e.swell, kMs, 0.05, 200); num("db", e.db, 1, -80, 12);
            s.thumps.push_back(e);
        } else if (kind == "strike") {
            Strike e;
            double modes = e.modes, count = e.count;
            num("at", e.at, kMs, 0, 20000); num("db", e.db, 1, -80, 12); num("length", e.length, kMs, 1, 10000); num("width", e.width, kMs, 1, 10000);
            num("thick", e.thick, kMs, 0.02, 1000); num("hz", e.hz, 1, 20, 20000); num("contact", e.contact, kMs, 0.01, 50); num("damp", e.damp, 1, 0, 1);
            num("hit", e.hit, 1, 0, 1); num("ear", e.ear, 1, 0, 1); num("modes", modes, 1, 1, 32);
            word("body", e.body, {"bar", "plate"}); word("hold", e.hold, {"free", "clamp", "pin"});
            word("solid", e.solid, {"steel", "bronze", "glass", "stone", "wood", "plywood", "plastic", "paper", "ice"});
            num("count", count, 1, 1, 400); num("span", e.span, kMs, 0, 20000); num("uneven", e.uneven, 1, 0, 1); num("spread", e.spread, 1, 0, 24);
            e.modes = static_cast<int>(modes);
            e.count = static_cast<int>(count);
            if (error.empty() && e.count > 1 && e.span <= 0) error = "several strokes need a span";
            work += e.count * e.modes * s.length;
            s.strikes.push_back(e);
        } else if (kind == "room") {
            if (f.find("ms") == f.end()) error = "room needs ms";
            num("ms", s.room.seconds, kMs, 0, 20000); num("db", s.room.db, 1, -80, 6); num("before", s.room.before, kMs, 0, 500); num("bright", s.room.bright, 1, 200, 20000);
        } else {
            error = "unknown element: " + kind;
        }
        if (error.empty() && !f.empty()) error = "unknown key for " + kind + ": " + f.begin()->first;
        if (error.empty() && work > 2500) error = "too much to add up; fewer grains or strokes, less ring, or fewer modes";
        if (!error.empty()) error = "line " + std::to_string(row) + ": " + error;
    }
    if (error.empty() && !named) error = "no sound in the recipe";
    return s;
}

}  // namespace se

#pragma pop_macro("max")
#pragma pop_macro("min")
