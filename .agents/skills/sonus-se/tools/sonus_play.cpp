// sonus_play: plays recipes or WAV files through Sonus itself, on its manual output, the way a game does it (one static
// buffer per sound), writes what Sonus rendered, and checks that it is the same sound.
#include <snd/sonus.h>

#include <cstdio>

#include "wav.hpp"

namespace {
constexpr std::uint32_t kBlock = 256, kRate = 48000;

bool samples_of(const std::string& path, std::vector<float>& out) {
    std::string why;
    if (path.size() > 3 && path.compare(path.size() - 3, 3, ".se") == 0) {
        std::error_code ignored;
        std::ifstream f;
        if (std::filesystem::is_regular_file(path, ignored)) f.open(path, std::ios::binary);
        const std::string text((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
        const se::Sound s = se::parse(text, why);
        if (text.empty()) why = "can't be read, or empty";
        if (why.empty()) out = se::render(s, kRate);
    } else {
        io::Samples x;
        if (io::read_wav(path, x, why)) out.assign(x.begin(), x.end());
    }
    if (!why.empty()) std::fprintf(stderr, "sonus_play: %s: %s\n", path.c_str(), why.c_str());
    return why.empty() && !out.empty();
}

// How far `got` is from the best scaled and delayed copy of `want`, in dB (lower is closer).
double leftover_db(const std::vector<float>& want, const std::vector<double>& got) {
    std::size_t delay = 0;
    double best = 0;
    for (std::size_t d = 0; d <= 4 * kBlock && d < got.size(); ++d) {
        double dot = 0;
        for (std::size_t i = 0; i < want.size() && i + d < got.size(); ++i) dot += want[i] * got[i + d];
        if (std::fabs(dot) > best) { best = std::fabs(dot); delay = d; }
    }
    double ww = 1e-30, wg = 0, gg = 1e-30, rest = 0;
    for (std::size_t i = 0; i < want.size() && i + delay < got.size(); ++i) { ww += static_cast<double>(want[i]) * want[i]; wg += want[i] * got[i + delay]; }
    for (std::size_t i = 0; i < got.size(); ++i) {
        const double w = i >= delay && i - delay < want.size() ? want[i - delay] : 0.0;
        const double d = got[i] - wg / ww * w;
        rest += d * d;
        gg += got[i] * got[i];
    }
    return 10.0 * std::log10(rest / gg + 1e-16);
}
}  // namespace

int main(int argc, char** argv) {
    if (argc < 3) {
        std::fputs("sonus_play OUT_FOLDER RECIPE.se|FILE.wav ...\n", stderr);
        return 2;
    }
    snd_config config;
    snd_config_init(&config);
    config.sample_rate = kRate;
    config.block_size = kBlock;
    config.output_kind = SND_OUTPUT_MANUAL;
    snd_system* sonus = nullptr;
    if (snd_create(&config, nullptr, nullptr, &sonus) != SND_OK) {
        std::fputs("sonus_play: Sonus did not start\n", stderr);
        return 1;
    }
    int bad = 0;
    std::map<std::string, int> names;
    for (int a = 2; a < argc; ++a) {
        const std::string path = argv[a];
        std::vector<float> x;
        if (!samples_of(path, x)) { ++bad; continue; }
        float* channel[1] = {x.data()};
        const snd_user_buffer_desc desc{channel, 1, static_cast<std::uint32_t>(x.size()), kRate, SND_USER_BUFFER_STATIC, 0, 0};
        const snd_user_buffer_handle buffer = snd_create_user_buffer(sonus, &desc);
        const snd_playback_handle playing = snd_play_user_buffer_ex(sonus, buffer, SND_ID_NONE, 1.0f, 1.0f, snd_emitter_handle{0}, nullptr);
        snd_update(sonus);
        std::vector<float> heard;
        for (std::size_t done = 0; done < x.size() + kRate / 10; done += kBlock) {
            heard.resize(heard.size() + kBlock * 2);
            snd_advance_output(sonus, 1, heard.data() + heard.size() - kBlock * 2, kBlock);
            snd_update(sonus);
        }
        std::vector<double> left(heard.size() / 2);
        double peak = 0;
        for (std::size_t i = 0; i < left.size(); ++i) peak = std::max(peak, std::fabs(left[i] = heard[2 * i]));
        const double off = leftover_db(x, left);
        std::string name = std::filesystem::path(path).stem().string();
        if (const int seen = names[name]++; seen > 0) name += "-" + std::to_string(seen + 1);
        const std::string out = (std::filesystem::path(argv[1]) / (name + ".sonus.wav")).string();
        double top = 0;
        for (const float v : x) top = std::max(top, static_cast<double>(std::fabs(v)));
        const bool saved = io::write_wav(out, heard, 2);
        // Each side gets 0.707 of a mono sound in the middle.
        const bool ok = buffer.value != 0 && playing.value != 0 && peak > 0.6 * top && peak < 0.8 * top && off < -30 && saved;
        std::printf("%s: %s, peak %.3f of %.3f (0.707 expected), differs from the formula by %.0f dB (limit -30) -> %s\n", path.c_str(), ok ? "pass" : "FAIL", peak, top, off, saved ? out.c_str() : "not written");
        bad += ok ? 0 : 1;
        snd_destroy_user_buffer(sonus, buffer);
        for (int k = 0; k < 100 && snd_get_user_buffer_released(sonus, buffer) == 0; ++k) {
            snd_advance_output(sonus, 1, nullptr, 0);
            snd_update(sonus);
        }
    }
    snd_destroy(sonus);
    return bad == 0 ? 0 : 1;
}
